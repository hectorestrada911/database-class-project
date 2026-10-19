-- Business logic lives in the database. The website is a thin client that
-- calls these functions over Supabase RPC; each call is one transaction.

-- ------------------------------------------------------------------ helpers

create function extract_skill_ids(p_text text)
returns table (skill_id smallint, hits int)
language sql stable set search_path = public as $$
  select a.skill_id, count(*)::int
  from skill_aliases a
  where lower(p_text) ~ a.pattern
  group by a.skill_id
$$;

create function classify_level(p_title text)
returns text language sql immutable as $$
  select case
    when p_title ~* '\m(intern|internship|co-?op)\M' then 'intern'
    when p_title ~* '(new[ -]?grad|university grad|graduate|early career|entry[ -]?level|campus|class of 20)' then 'new_grad'
    when p_title ~* '\m(staff|principal|distinguished|director|head of|vp)\M' then 'staff'
    when p_title ~* '\m(senior|lead)\M|\msr\M|\m(iii|iv)\M' then 'senior'
    when p_title ~* '\m(junior|associate)\M|\mjr\M|\m(i|1)\M\s*($|[,(-])' then 'junior'
    when p_title ~* '\m(ii|2|mid)\M' then 'mid'
    else 'unknown'
  end
$$;

-- Raises instead of returning false so a bad workspace id can never fall
-- through to a query that silently returns nothing.
create function touch_workspace(p_ws uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update workspaces set last_active_at = now() where workspace_id = p_ws;
  if not found then
    raise exception 'unknown workspace' using errcode = '28000';
  end if;
end $$;

-- ----------------------------------------------------------------- triggers

create function trg_jobs_classify() returns trigger language plpgsql as $$
begin
  new.level := classify_level(new.title);
  return new;
end $$;

create trigger jobs_classify
before insert or update of title on jobs
for each row execute function trg_jobs_classify();

create function trg_saved_jobs_touch() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger saved_jobs_touch
before update on saved_jobs
for each row execute function trg_saved_jobs_touch();

create function trg_stage_history() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' or new.stage is distinct from old.stage then
    insert into stage_history (workspace_id, job_id, from_stage, to_stage)
    values (new.workspace_id, new.job_id,
            case when tg_op = 'UPDATE' then old.stage end, new.stage);
  end if;
  return new;
end $$;

create trigger saved_jobs_history
after insert or update of stage on saved_jobs
for each row execute function trg_stage_history();

create function trg_message_status() returns trigger language plpgsql as $$
begin
  if new.status = 'draft' then
    new.sent_at := null;
    new.replied_at := null;
  else
    new.sent_at := coalesce(new.sent_at, now());
    if new.status = 'replied' then
      new.replied_at := coalesce(new.replied_at, now());
    else
      new.replied_at := null;
    end if;
  end if;
  return new;
end $$;

create trigger messages_status
before insert or update of status on messages
for each row execute function trg_message_status();

-- Sending a message is a pipeline event: the job moves to "messaged" unless
-- it is already further along.
create function trg_message_advances_job() returns trigger language plpgsql as $$
begin
  if new.status <> 'draft' and (tg_op = 'INSERT' or old.status = 'draft') then
    insert into saved_jobs (workspace_id, job_id, stage)
    values (new.workspace_id, new.job_id, 'messaged')
    on conflict (workspace_id, job_id) do update
      set stage = 'messaged'
      where saved_jobs.stage = 'saved';
  end if;
  return new;
end $$;

create trigger messages_advance
after insert or update of status on messages
for each row execute function trg_message_advances_job();

-- ------------------------------------------------------------------ ingest
-- Called by scripts/ingest.mjs with the database owner role, never by anon.

create function ingest_board(p_ats text, p_token text, p_name text, p_jobs jsonb)
returns json language plpgsql set search_path = public as $$
declare
  v_company bigint;
  v_ins int;
  v_upd int;
  v_closed int;
begin
  insert into companies (name, ats, board_token)
  values (p_name, p_ats, p_token)
  on conflict (ats, board_token) do update set name = excluded.name
  returning company_id into v_company;

  with incoming as (
    select *
    from jsonb_to_recordset(p_jobs) as x (
      external_id text, title text, location text, is_remote boolean,
      url text, description text, posted_at timestamptz)
  ), up as (
    insert into jobs (company_id, external_id, title, location, is_remote, url, description, posted_at)
    select v_company, external_id, title, coalesce(location, ''), coalesce(is_remote, false),
           url, coalesce(description, ''), posted_at
    from incoming
    on conflict (company_id, external_id) do update
      set title = excluded.title,
          location = excluded.location,
          is_remote = excluded.is_remote,
          url = excluded.url,
          description = excluded.description,
          last_seen_at = now(),
          is_open = true
    returning (xmax = 0) as inserted
  )
  select count(*) filter (where inserted), count(*) filter (where not inserted)
  into v_ins, v_upd
  from up;

  insert into job_skills (job_id, skill_id, weight)
  select j.job_id, e.skill_id, round(least(1 + ln(e.hits::numeric), 3), 1)
  from jobs j
  cross join lateral extract_skill_ids(j.title || ' ' || j.description) e
  where j.company_id = v_company
    and not exists (select 1 from job_skills js where js.job_id = j.job_id)
  on conflict do nothing;

  update jobs
  set is_open = false
  where company_id = v_company
    and is_open
    and external_id not in (select x ->> 'external_id' from jsonb_array_elements(p_jobs) x);
  get diagnostics v_closed = row_count;

  return json_build_object('company_id', v_company, 'inserted', v_ins, 'updated', v_upd, 'closed', v_closed);
end $$;

-- ------------------------------------------------------------ public API

create function create_workspace()
returns uuid language sql security definer set search_path = public as $$
  insert into workspaces default values returning workspace_id
$$;

create function update_profile(p_ws uuid, p_name text, p_school text, p_grad_year int, p_proof text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform touch_workspace(p_ws);
  update workspaces
  set display_name = nullif(trim(p_name), ''),
      school       = nullif(trim(p_school), ''),
      grad_year    = p_grad_year,
      proof_point  = nullif(trim(p_proof), '')
  where workspace_id = p_ws;
end $$;

create function get_profile(p_ws uuid)
returns json language plpgsql security definer set search_path = public as $$
declare
  v json;
begin
  perform touch_workspace(p_ws);
  select json_build_object(
    'display_name', w.display_name,
    'school', w.school,
    'grad_year', w.grad_year,
    'proof_point', w.proof_point,
    'resume', (
      select json_build_object(
        'resume_id', r.resume_id,
        'file_name', r.file_name,
        'uploaded_at', r.uploaded_at,
        'skills', (select coalesce(json_agg(s.name order by s.name), '[]')
                   from resume_skills rs join skills s using (skill_id)
                   where rs.resume_id = r.resume_id and s.category = 'hard'))
      from resumes r
      where r.workspace_id = w.workspace_id
      order by r.uploaded_at desc
      limit 1))
  into v
  from workspaces w
  where w.workspace_id = p_ws;
  return v;
end $$;

create function add_resume(p_ws uuid, p_file_name text, p_body text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_id bigint;
begin
  perform touch_workspace(p_ws);
  insert into resumes (workspace_id, file_name, body)
  values (p_ws, left(coalesce(nullif(trim(p_file_name), ''), 'resume.pdf'), 200), p_body)
  returning resume_id into v_id;

  insert into resume_skills (resume_id, skill_id)
  select v_id, skill_id from extract_skill_ids(p_body);

  return json_build_object(
    'resume_id', v_id,
    'skills', (select coalesce(json_agg(s.name order by s.name), '[]')
               from resume_skills rs join skills s using (skill_id)
               where rs.resume_id = v_id and s.category = 'hard'));
end $$;

create function get_search(p_ws uuid, p_search_id bigint)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_resume bigint;
  v json;
begin
  perform touch_workspace(p_ws);
  select resume_id into v_resume
  from searches
  where search_id = p_search_id and workspace_id = p_ws;
  if not found then
    raise exception 'search not found' using errcode = 'P0002';
  end if;

  select json_build_object(
    'search', (select row_to_json(s) from (
                 select search_id, role_query, level_filter, remote_only, max_age_days, created_at,
                        resume_id is not null as used_resume
                 from searches where search_id = p_search_id) s),
    'results', coalesce((
      select json_agg(r order by r.rank)
      from (
        select sr.rank, sr.score, v.*,
          coalesce((select array_agg(s.name order by js.weight desc, s.name)
                    from job_skills js
                    join skills s using (skill_id)
                    join resume_skills rs on rs.skill_id = js.skill_id and rs.resume_id = v_resume
                    where js.job_id = v.job_id and s.category = 'hard'), '{}') as matched,
          coalesce((select array_agg(x.name)
                    from (select s.name
                          from job_skills js join skills s using (skill_id)
                          where js.job_id = v.job_id and s.category = 'hard'
                            and not exists (select 1 from resume_skills rs
                                            where rs.resume_id = v_resume and rs.skill_id = js.skill_id)
                          order by js.weight desc, s.name
                          limit 6) x), '{}') as missing,
          exists (select 1 from saved_jobs sj where sj.workspace_id = p_ws and sj.job_id = v.job_id) as saved
        from search_results sr
        join v_open_jobs v using (job_id)
        where sr.search_id = p_search_id
      ) r), '[]'),
    'demand', coalesce((
      select json_agg(d order by d.jobs desc, d.name)
      from (
        select s.name, count(*) as jobs,
               exists (select 1 from resume_skills rs where rs.resume_id = v_resume and rs.skill_id = s.skill_id) as have
        from search_results sr
        join job_skills js using (job_id)
        join skills s using (skill_id)
        where sr.search_id = p_search_id and s.category = 'hard'
        group by s.skill_id, s.name
        order by count(*) desc, s.name
        limit 12
      ) d), '[]'))
  into v;
  return v;
end $$;

create function run_search(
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
               least(c.title_rank * 10, 1) * 35
               + case when p_resume_id is null then 0
                      else coalesce(f.matched_w / nullif(f.total_w, 0), 0) * 40 end
               + greatest(0, 1 - extract(epoch from now() - c.posted_at) / 86400.0 / p_max_age_days)
                 * case when p_resume_id is null then 65 else 25 end
             )::numeric, 1) as score
      from (
        select j.job_id, j.posted_at, ts_rank_cd(j.title_doc, v_tsq) as title_rank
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
  where rank <= least(greatest(p_limit, 1), 100);

  return get_search(p_ws, v_search);
end $$;

create function list_searches(p_ws uuid)
returns json language plpgsql security definer set search_path = public as $$
begin
  perform touch_workspace(p_ws);
  return coalesce((
    select json_agg(x order by x.created_at desc)
    from (
      select s.search_id, s.role_query, s.level_filter, s.created_at,
             count(sr.job_id) as results
      from searches s
      left join search_results sr using (search_id)
      where s.workspace_id = p_ws
      group by s.search_id
      order by s.created_at desc
      limit 12
    ) x), '[]');
end $$;

create function get_job(p_ws uuid, p_job_id bigint)
returns json language plpgsql security definer set search_path = public as $$
declare
  v json;
begin
  perform touch_workspace(p_ws);
  select json_build_object(
    'job', (select row_to_json(x) from (
              select j.job_id, j.title, j.location, j.is_remote, j.level, j.url, j.posted_at,
                     left(j.description, 4000) as description, c.company_id, c.name as company
              from jobs j join companies c using (company_id)
              where j.job_id = p_job_id) x),
    'skills', coalesce((select json_agg(s.name order by js.weight desc, s.name)
                        from job_skills js join skills s using (skill_id)
                        where js.job_id = p_job_id and s.category = 'hard'), '[]'),
    'stage', (select stage from saved_jobs where workspace_id = p_ws and job_id = p_job_id),
    'roles', (select json_agg(r order by r.contact_role_id)
              from (select cr.contact_role_id, cr.label, cr.search_keywords, cr.why
                    from contact_roles cr, jobs j
                    where j.job_id = p_job_id and j.level = any (cr.best_for_level)) r),
    'contacts', coalesce((select json_agg(k order by k.created_at desc)
                          from (select ct.contact_id, ct.contact_role_id, ct.full_name, ct.linkedin_url, ct.email, ct.created_at
                                from contacts ct join jobs j on j.company_id = ct.company_id
                                where j.job_id = p_job_id and ct.workspace_id = p_ws) k), '[]'),
    'messages', coalesce((select json_agg(m order by m.created_at desc)
                          from (select message_id, contact_role_id, contact_id, channel, subject, body, status, created_at, sent_at
                                from messages
                                where workspace_id = p_ws and job_id = p_job_id) m), '[]'))
  into v;
  if v ->> 'job' is null then
    raise exception 'job not found' using errcode = 'P0002';
  end if;
  return v;
end $$;

create function save_contact(p_ws uuid, p_job_id bigint, p_role_id int, p_name text, p_linkedin text, p_email text)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  v_id bigint;
begin
  perform touch_workspace(p_ws);
  insert into contacts (workspace_id, company_id, contact_role_id, full_name, linkedin_url, email)
  select p_ws, j.company_id, p_role_id, trim(p_name), nullif(trim(p_linkedin), ''), nullif(lower(trim(p_email)), '')
  from jobs j where j.job_id = p_job_id
  returning contact_id into v_id;
  return v_id;
end $$;

create function delete_contact(p_ws uuid, p_contact_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform touch_workspace(p_ws);
  delete from contacts where contact_id = p_contact_id and workspace_id = p_ws;
end $$;

create function save_message(
  p_ws uuid, p_job_id bigint, p_role_id int, p_contact_id bigint,
  p_channel text, p_subject text, p_body text, p_status text default 'draft')
returns bigint language plpgsql security definer set search_path = public as $$
declare
  v_id bigint;
begin
  perform touch_workspace(p_ws);
  if p_contact_id is not null and not exists (
       select 1 from contacts where contact_id = p_contact_id and workspace_id = p_ws) then
    raise exception 'contact not found' using errcode = 'P0002';
  end if;
  insert into messages (workspace_id, job_id, contact_role_id, contact_id, channel, subject, body, status)
  values (p_ws, p_job_id, p_role_id, p_contact_id, p_channel, nullif(trim(p_subject), ''), p_body, p_status)
  returning message_id into v_id;
  return v_id;
end $$;

create function set_message_status(p_ws uuid, p_message_id bigint, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform touch_workspace(p_ws);
  update messages set status = p_status
  where message_id = p_message_id and workspace_id = p_ws;
end $$;

create function delete_message(p_ws uuid, p_message_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform touch_workspace(p_ws);
  delete from messages where message_id = p_message_id and workspace_id = p_ws;
end $$;

create function set_stage(p_ws uuid, p_job_id bigint, p_stage text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform touch_workspace(p_ws);
  insert into saved_jobs (workspace_id, job_id, stage)
  values (p_ws, p_job_id, p_stage)
  on conflict (workspace_id, job_id) do update set stage = excluded.stage;
end $$;

create function unsave_job(p_ws uuid, p_job_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform touch_workspace(p_ws);
  delete from saved_jobs where workspace_id = p_ws and job_id = p_job_id;
end $$;

create function get_pipeline(p_ws uuid)
returns json language plpgsql security definer set search_path = public as $$
begin
  perform touch_workspace(p_ws);
  return json_build_object(
    'jobs', coalesce((
      select json_agg(x order by x.sort_order, x.updated_at desc)
      from (
        select sj.job_id, sj.stage, st.sort_order, sj.updated_at, j.title, j.url, j.location, j.posted_at,
               c.name as company,
               count(m.message_id) as messages,
               count(m.message_id) filter (where m.status = 'replied') as replies
        from saved_jobs sj
        join stages st using (stage)
        join jobs j using (job_id)
        join companies c using (company_id)
        left join messages m on m.workspace_id = sj.workspace_id and m.job_id = sj.job_id
        where sj.workspace_id = p_ws
        group by sj.job_id, sj.stage, st.sort_order, sj.updated_at, j.job_id, c.name
      ) x), '[]'),
    'stages', (select json_agg(json_build_object('stage', st.stage,
                 'jobs', coalesce((select p.jobs from v_pipeline p
                                   where p.workspace_id = p_ws and p.stage = st.stage), 0))
               order by st.sort_order)
               from stages st),
    'funnel', (select row_to_json(f) from v_message_funnel f where f.workspace_id = p_ws),
    'history', coalesce((
      select json_agg(h order by h.changed_at desc)
      from (select sh.job_id, sh.from_stage, sh.to_stage, sh.changed_at, j.title, c.name as company
            from stage_history sh join jobs j using (job_id) join companies c using (company_id)
            where sh.workspace_id = p_ws
            order by sh.changed_at desc limit 15) h), '[]'));
end $$;

create function market_pulse()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'open_jobs', (select count(*) from v_open_jobs),
    'last_24h', (select count(*) from v_open_jobs where hours_ago <= 24),
    'companies_hiring', (select count(*) from v_company_hiring),
    'last_ingest', (select max(last_seen_at) from jobs),
    'top_companies', (select json_agg(t) from (
                        select company, posted_this_week from v_company_hiring
                        order by posted_this_week desc, company limit 10) t),
    'top_skills', (select json_agg(t) from (
                     select s.name, count(*) as jobs
                     from v_open_jobs v
                     join job_skills js using (job_id)
                     join skills s using (skill_id)
                     where v.hours_ago <= 24 * 7 and s.category = 'hard'
                     group by s.name order by count(*) desc limit 12) t))
$$;

-- ------------------------------------------------------------------ grants

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  create_workspace(),
  update_profile(uuid, text, text, int, text),
  get_profile(uuid),
  add_resume(uuid, text, text),
  run_search(uuid, text, bigint, text, boolean, int, int),
  get_search(uuid, bigint),
  list_searches(uuid),
  get_job(uuid, bigint),
  save_contact(uuid, bigint, int, text, text, text),
  delete_contact(uuid, bigint),
  save_message(uuid, bigint, int, bigint, text, text, text, text),
  set_message_status(uuid, bigint, text),
  delete_message(uuid, bigint),
  set_stage(uuid, bigint, text),
  unsave_job(uuid, bigint),
  get_pipeline(uuid),
  market_pulse()
to anon, authenticated;
