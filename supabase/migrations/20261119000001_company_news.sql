-- "New this week at ..." for the home page: every company that posted in the
-- last seven days, how many roles, and its newest one (so a name can open a real posting). Public, read only.
-- Built on v_company_hiring so the home page and the pulse count the same way.

create or replace function company_news(p_limit int default 120)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x), '[]')
  from (
    select h.company, h.open_roles, h.posted_this_week, h.latest_post,
           n.job_id as latest_job_id, n.title as latest_title
    from v_company_hiring h
    cross join lateral (
      select j.job_id, j.title
      from jobs j
      where j.company_id = h.company_id and j.is_open
      order by j.posted_at desc, j.job_id desc
      limit 1
    ) n
    order by h.posted_this_week desc, h.company
    limit least(greatest(p_limit, 1), 600)
  ) x
$$;

revoke execute on function company_news(int) from public;
grant execute on function company_news(int) to anon, authenticated;
