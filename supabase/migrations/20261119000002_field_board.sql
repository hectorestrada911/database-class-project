-- The home page asks "what kind of job?" and answers with live postings.
-- For each field (a title query, same syntax as run_search) this returns how
-- many roles are open, how many are new this week, and the newest role at each
-- of the named companies. Public, read only, bounded inputs.

create or replace function field_board(p_queries text[], p_names text[], p_per int default 8)
returns json language sql stable security definer set search_path = public as $$
  with names as (
    select distinct k
    from unnest(p_names[1:300]) raw,
         lateral (select regexp_replace(lower(raw), '[^a-z0-9]', '', 'g') as k) s
    where length(k) between 2 and 40
  ),
  famous as (
    select c.company_id, c.name
    from companies c
    where exists (
      select 1 from names n
      where regexp_replace(lower(c.name), '[^a-z0-9]', '', 'g') like n.k || '%'
    )
  )
  select coalesce(json_agg(json_build_object(
           'query', f.q,
           'open', n.open,
           'new_this_week', n.new_this_week,
           'jobs', top.jobs
         ) order by f.ord), '[]')
  from unnest(p_queries[1:12]) with ordinality f(q, ord)
  cross join lateral (select websearch_to_tsquery('english', left(f.q, 400)) as tsq) t
  cross join lateral (
    select count(*) as open,
           count(*) filter (where j.posted_at > now() - interval '7 days') as new_this_week
    from jobs j
    where j.is_open and j.posted_at > now() - interval '30 days' and j.title_doc @@ t.tsq
  ) n
  cross join lateral (
    select coalesce(json_agg(d order by d.posted_at desc), '[]') as jobs
    from (
      select * from (
        select distinct on (j.company_id)
               j.job_id, j.title, fc.name as company, j.location, j.is_remote, j.posted_at
        from jobs j
        join famous fc using (company_id)
        where j.is_open and j.posted_at > now() - interval '30 days' and j.title_doc @@ t.tsq
        order by j.company_id, j.posted_at desc, j.job_id desc
      ) newest
      order by newest.posted_at desc
      limit least(greatest(p_per, 1), 30)
    ) d
  ) top
$$;

revoke execute on function field_board(text[], text[], int) from public;
grant execute on function field_board(text[], text[], int) to anon, authenticated;
