-- The home list sorted every matching role from the last 180 days, which got
-- slow enough to time out, so the page drew nothing. Walk the newest postings
-- first. The count still covers the whole open window.

create or replace function field_board(p_queries text[], p_names text[], p_per int default 8)
returns json language sql stable security definer
set search_path = public
set statement_timeout = '8s'
as $$
  select coalesce(json_agg(json_build_object(
           'query', f.q,
           'open', n.open,
           'new_this_week', n.new_this_week,
           'jobs', top.jobs
         ) order by f.ord), '[]')
  from unnest(p_queries[1:8]) with ordinality f(q, ord)
  cross join lateral (select websearch_to_tsquery('english', left(f.q, 400)) as tsq) t
  cross join lateral (
    select count(*)::int as open,
           count(*) filter (where j.posted_at > now() - interval '7 days')::int as new_this_week
    from jobs j
    where j.is_open
      and j.posted_at > now() - interval '180 days'
      and j.title_doc @@ t.tsq
  ) n
  cross join lateral (
    select coalesce(json_agg(d order by d.posted_at desc), '[]') as jobs
    from (
      select * from (
        select distinct on (r.company_id)
               r.job_id, r.title, c.name as company, r.location, r.is_remote, r.posted_at
        from (
          select j.job_id, j.company_id, j.title, j.location, j.is_remote, j.posted_at
          from jobs j
          where j.is_open
            and j.posted_at > now() - interval '21 days'
            and j.title_doc @@ t.tsq
          order by j.posted_at desc
          limit 200
        ) r
        join companies c using (company_id)
        order by r.company_id, r.posted_at desc, r.job_id desc
      ) one
      order by one.posted_at desc
      limit least(greatest(coalesce(p_per, 8), 1), 24)
    ) d
  ) top
$$;

revoke execute on function field_board(text[], text[], int) from public;
grant execute on function field_board(text[], text[], int) to anon, authenticated;

notify pgrst, 'reload schema';
