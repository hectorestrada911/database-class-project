-- Live "just posted" feed for the home page. Public, read only, newest first.

create function latest_jobs(p_limit int default 8)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x), '[]')
  from (
    select v.job_id, v.title, v.company, v.location, v.is_remote, v.level, v.posted_at, v.url
    from v_open_jobs v
    where v.title ~* '(engineer|developer|data|product|design|analyst|scientist)'
      and v.title !~* '(director|principal|head of|vp|staff)'
    order by v.posted_at desc
    limit least(greatest(p_limit, 1), 20)
  ) x
$$;

revoke execute on function latest_jobs(int) from public;
grant execute on function latest_jobs(int) to anon, authenticated;
