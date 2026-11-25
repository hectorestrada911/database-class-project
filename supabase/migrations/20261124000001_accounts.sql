-- An account is a Supabase login. The password is hashed by Supabase Auth and
-- never stored here. Each login owns one workspace. A workspace with no owner
-- can be claimed once, so a browser that already has notes keeps them.

alter table workspaces add column if not exists user_id uuid unique references auth.users (id) on delete cascade;

create or replace function touch_workspace(p_ws uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_owner uuid;
begin
  if auth.uid() is null then
    raise exception 'sign in required' using errcode = '28000';
  end if;
  select user_id into v_owner from workspaces where workspace_id = p_ws;
  if not found or v_owner is distinct from auth.uid() then
    raise exception 'unknown workspace' using errcode = '28000';
  end if;
  update workspaces set last_active_at = now() where workspace_id = p_ws;
end $$;

create or replace function create_workspace()
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'sign in required' using errcode = '28000';
  end if;
  select workspace_id into v_id from workspaces where user_id = auth.uid();
  if v_id is not null then
    return v_id;
  end if;
  insert into workspaces (user_id) values (auth.uid()) returning workspace_id into v_id;
  return v_id;
end $$;

-- Returns this login's workspace. If they already had notes in this browser,
-- and nobody owns that workspace yet, those notes become theirs.
create or replace function claim_workspace(p_ws uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'sign in required' using errcode = '28000';
  end if;
  select workspace_id into v_id from workspaces where user_id = auth.uid();
  if v_id is not null then
    return v_id;
  end if;
  if p_ws is not null then
    update workspaces set user_id = auth.uid(), last_active_at = now()
    where workspace_id = p_ws and user_id is null
    returning workspace_id into v_id;
    if v_id is not null then
      return v_id;
    end if;
  end if;
  insert into workspaces (user_id) values (auth.uid()) returning workspace_id into v_id;
  return v_id;
end $$;

revoke execute on function claim_workspace(uuid) from public, anon;
grant execute on function claim_workspace(uuid) to authenticated;
