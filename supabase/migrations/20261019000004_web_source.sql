-- Jobs found by the OpenAI web search step are stored as source 'web'.
-- They arrive a few at a time, so an import must not close the company's
-- other open jobs the way a full board snapshot does.

alter table companies drop constraint companies_ats_check;
alter table companies add constraint companies_ats_check check (ats in ('greenhouse', 'lever', 'ashby', 'web'));

drop function ingest_board(text, text, text, jsonb);

create function ingest_board(p_ats text, p_token text, p_name text, p_jobs jsonb, p_snapshot boolean default true)
returns json language plpgsql set search_path = public as $$
declare
  v_company bigint;
  v_ins int;
  v_upd int;
  v_closed int := 0;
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

  if p_snapshot then
    update jobs
    set is_open = false
    where company_id = v_company
      and is_open
      and external_id not in (select x ->> 'external_id' from jsonb_array_elements(p_jobs) x);
    get diagnostics v_closed = row_count;
  end if;

  return json_build_object('company_id', v_company, 'inserted', v_ins, 'updated', v_upd, 'closed', v_closed);
end $$;

revoke execute on function ingest_board(text, text, text, jsonb, boolean) from public, anon, authenticated;
