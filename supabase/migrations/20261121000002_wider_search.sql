-- Searches can look back six months, and a single search can return more than 100 jobs.

alter table searches drop constraint if exists searches_max_age_days_check;
alter table searches add constraint searches_max_age_days_check check (max_age_days between 1 and 365);

create or replace function run_search(
  p_ws uuid,
  p_role text,
  p_resume_id bigint default null,
  p_level text default 'any',
  p_remote_only boolean default false,
  p_max_age_days int default 14,
  p_limit int default 40)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_search bigint;
  v_tsq tsquery := websearch_to_tsquery('english', coalesce(p_role, ''));
begin
  perform touch_workspace(p_ws);
  if p_resume_id is not null and not exists (
       select 1 from resumes where resume_id = p_resume_id and workspace_id = p_ws) then
    raise exception 'resume not found' using errcode = 'P0002';
  end if;
  if p_level not in ('any', 'intern', 'new_grad', 'junior', 'mid', 'senior', 'staff') then
    raise exception 'bad level %', p_level using errcode = '22023';
  end if;
  if p_max_age_days < 1 or p_max_age_days > 365 then
    raise exception 'bad window %', p_max_age_days using errcode = '22023';
  end if;

  insert into searches (workspace_id, resume_id, role_query, level_filter, remote_only, max_age_days)
  values (p_ws, p_resume_id, trim(p_role), p_level, p_remote_only, p_max_age_days)
  returning search_id into v_search;

  insert into search_results (search_id, job_id, rank, score)
  select v_search, job_id, rank, score
  from (
    select job_id, score,
           row_number() over (order by score desc, posted_at desc, job_id) as rank
    from (
      select c.job_id, c.posted_at,
             round((
               case when c.title ilike '%' || trim(p_role) || '%' then 1 else 0 end
                 * case when p_resume_id is null then 30 else 15 end
               + least(c.title_rank * 5, 1) * case when p_resume_id is null then 20 else 10 end
               + case when p_resume_id is null then 0
                      else coalesce(f.matched_w / nullif(f.total_w, 0), 0) * 50 end
               + power(greatest(0, 1 - extract(epoch from now() - c.posted_at) / 86400.0 / p_max_age_days), 1.5)
                 * case when p_resume_id is null then 50 else 25 end
             )::numeric, 1) as score
      from (
        select j.job_id, j.title, j.posted_at, ts_rank_cd(j.title_doc, v_tsq) as title_rank
        from jobs j
        where j.is_open
          and j.posted_at > now() - make_interval(days => p_max_age_days)
          and j.title_doc @@ v_tsq
          and (p_level = 'any'
               or j.level = p_level
               or (p_level = 'new_grad' and j.level = 'junior'))
          and (not p_remote_only or j.is_remote)
      ) c
      cross join lateral (
        select coalesce(sum(js.weight) filter (where rs.skill_id is not null), 0) as matched_w,
               coalesce(sum(js.weight), 0) as total_w
        from job_skills js
        left join resume_skills rs on rs.skill_id = js.skill_id and rs.resume_id = p_resume_id
        where js.job_id = c.job_id
      ) f
    ) scored
  ) ranked
  where rank <= least(greatest(p_limit, 1), 400);

  return get_search(p_ws, v_search);
end $$;
