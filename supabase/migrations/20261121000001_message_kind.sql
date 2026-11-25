-- Which wording was sent, so a later reply can be counted against that kind.

alter table messages add column if not exists kind text check (kind is null or char_length(trim(kind)) between 1 and 40);

create or replace function get_job(p_ws uuid, p_job_id bigint)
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
                          from (select message_id, contact_role_id, contact_id, channel, subject, body, status, created_at, sent_at, kind
                                from messages
                                where workspace_id = p_ws and job_id = p_job_id) m), '[]'))
  into v;
  if v ->> 'job' is null then
    raise exception 'job not found' using errcode = 'P0002';
  end if;
  return v;
end $$;

drop function if exists save_message(uuid, bigint, int, bigint, text, text, text, text);

create function save_message(
  p_ws uuid, p_job_id bigint, p_role_id int, p_contact_id bigint,
  p_channel text, p_subject text, p_body text, p_status text default 'draft',
  p_kind text default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  v_id bigint;
begin
  perform touch_workspace(p_ws);
  if p_contact_id is not null and not exists (
       select 1 from contacts where contact_id = p_contact_id and workspace_id = p_ws) then
    raise exception 'contact not found' using errcode = 'P0002';
  end if;
  insert into messages (workspace_id, job_id, contact_role_id, contact_id, channel, subject, body, status, kind)
  values (p_ws, p_job_id, p_role_id, p_contact_id, p_channel, nullif(trim(p_subject), ''), p_body, p_status, nullif(trim(p_kind), ''))
  returning message_id into v_id;
  return v_id;
end $$;

create or replace function message_stats(p_ws uuid)
returns json language plpgsql security definer set search_path = public as $$
begin
  perform touch_workspace(p_ws);
  return json_build_object(
    'kinds', coalesce((
      select json_agg(x order by (x.replied::numeric / greatest(x.sent, 1)) desc, x.sent desc)
      from (
        select coalesce(nullif(trim(kind), ''), 'Earlier notes') as kind,
               count(*)::int as sent,
               count(*) filter (where status = 'replied')::int as replied
        from messages
        where workspace_id = p_ws and status in ('sent', 'replied')
        group by 1
      ) x), '[]'),
    'waiting', coalesce((
      select json_agg(w order by w.sent_at)
      from (
        select m.message_id, m.job_id, nullif(trim(m.kind), '') as kind, m.sent_at,
               j.title, c.name as company, ct.full_name as name
        from messages m
        join jobs j using (job_id)
        join companies c using (company_id)
        left join contacts ct on ct.contact_id = m.contact_id
        where m.workspace_id = p_ws
          and m.status = 'sent'
          and m.sent_at < now() - interval '7 days'
        order by m.sent_at
        limit 5
      ) w), '[]'));
end $$;

grant execute on function save_message(uuid, bigint, int, bigint, text, text, text, text, text) to anon, authenticated;
grant execute on function message_stats(uuid) to anon, authenticated;
