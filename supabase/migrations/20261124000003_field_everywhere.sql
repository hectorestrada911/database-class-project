-- The home list was only the newest role at a short list of famous companies,
-- inside 30 days. That scan timed out, and the page showed zero open roles.
-- Look at every open role from the last 180 days, one posting per company.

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
        select distinct on (j.company_id)
               j.job_id, j.title, c.name as company, j.location, j.is_remote, j.posted_at
        from jobs j
        join companies c using (company_id)
        where j.is_open
          and j.posted_at > now() - interval '180 days'
          and j.title_doc @@ t.tsq
        order by j.company_id, j.posted_at desc, j.job_id desc
      ) newest
      order by newest.posted_at desc
      limit least(greatest(coalesce(p_per, 8), 1), 30)
    ) d
  ) top
$$;

revoke execute on function field_board(text[], text[], int) from public;
grant execute on function field_board(text[], text[], int) to anon, authenticated;

notify pgrst, 'reload schema';
