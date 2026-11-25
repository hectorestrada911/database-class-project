-- Testers can send 20 messages a day. The limit is enforced here, not in the browser.
-- One account is unlimited. The address is read from the login token, so it cannot be faked.

create or replace function assert_daily_send(p_ws uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_today int;
  v_start timestamptz := date_trunc('day', now() at time zone 'America/Los_Angeles') at time zone 'America/Los_Angeles';
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) = 'crezcze@gmail.com' then
    return;
  end if;
  select count(*)::int into v_today
  from messages
  where workspace_id = p_ws
    and status in ('sent', 'replied')
    and coalesce(sent_at, created_at) >= v_start;
  if v_today >= 20 then
    raise exception 'You can send 20 messages a day. Try again tomorrow.' using errcode = 'P0001';
  end if;
end $$;

revoke execute on function assert_daily_send(uuid) from public, anon, authenticated;

create or replace function save_message(
  p_ws uuid, p_job_id bigint, p_role_id int, p_contact_id bigint,
  p_channel text, p_subject text, p_body text, p_status text default 'draft',
  p_kind text default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  v_id bigint;
begin
  perform touch_workspace(p_ws);
  if p_status in ('sent', 'replied') then
    perform assert_daily_send(p_ws);
  end if;
  if p_contact_id is not null and not exists (
       select 1 from contacts where contact_id = p_contact_id and workspace_id = p_ws) then
    raise exception 'contact not found' using errcode = 'P0002';
  end if;
  insert into messages (workspace_id, job_id, contact_role_id, contact_id, channel, subject, body, status, kind)
  values (p_ws, p_job_id, p_role_id, p_contact_id, p_channel, nullif(trim(p_subject), ''), p_body, p_status, nullif(trim(p_kind), ''))
  returning message_id into v_id;
  return v_id;
end $$;

create or replace function set_message_status(p_ws uuid, p_message_id bigint, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_old text;
begin
  perform touch_workspace(p_ws);
  select status into v_old from messages where message_id = p_message_id and workspace_id = p_ws;
  if v_old is null then
    return;
  end if;
  if p_status in ('sent', 'replied') and v_old = 'draft' then
    perform assert_daily_send(p_ws);
  end if;
  update messages set status = p_status
  where message_id = p_message_id and workspace_id = p_ws;
end $$;

create or replace function message_stats(p_ws uuid)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_today int;
  v_unlimited boolean := lower(coalesce(auth.jwt() ->> 'email', '')) = 'crezcze@gmail.com';
  v_start timestamptz := date_trunc('day', now() at time zone 'America/Los_Angeles') at time zone 'America/Los_Angeles';
begin
  perform touch_workspace(p_ws);
  select count(*)::int into v_today
  from messages
  where workspace_id = p_ws
    and status in ('sent', 'replied')
    and coalesce(sent_at, created_at) >= v_start;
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
      ) w), '[]'),
    'allowance', json_build_object(
      'limit', case when v_unlimited then null else 20 end,
      'sent_today', v_today,
      'unlimited', v_unlimited
    ));
end $$;
