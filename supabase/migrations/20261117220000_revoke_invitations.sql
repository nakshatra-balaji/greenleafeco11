-- Revoking a pending invitation (admin and volunteering plan entry 8.3;
-- iteration plan Global and 1C, "revoked invitations grant nothing"; project
-- owner's decisions, 2026-11-17).
--
-- Sending an invitation creates the invitee's login and profile at once, so
-- revoking has to take both away. revoke_invitation() marks the invitation
-- revoked and deletes the invitee's profile in one transaction, so they lose
-- the role at once; the invite-user Edge Function then deletes the login
-- through Supabase's admin API, which stops the link working (decided
-- 2026-11-17: this order, rather than deleting the login first, so an invitee
-- who finishes accepting at that moment can't have an accepted account
-- deleted). Revoking again returns the login if it's still there, so a
-- deletion that failed can be finished.
--
-- A revoked invitation grants nothing: the sign-up trigger, accepting, and
-- invitation_pending() ignore it. Inviting the same email again re-sends it,
-- as for an expired one, and clears revoked_at.

alter table public.invitations
  add column revoked_at timestamptz,
  add constraint invitations_revoked_not_accepted check (revoked_at is null or accepted_at is null);

-- Revokes a pending invitation for the administrator p_revoked_by, and returns
-- the ID of the invitee's login for the Edge Function to delete, or null if
-- there's none. Revoking again returns the login if it's still there. Called
-- only by the invite-user Edge Function, which has checked the caller.
-- Errors:
--   42501 p_revoked_by isn't an administrator
--   P0002 no such invitation
--   55000 accepted; expired; or the invitee has records that must be kept,
--         such as a review decision, so their account can't go
create function public.revoke_invitation(p_invitation_id uuid, p_revoked_by uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invitation public.invitations;
  v_email text;
  v_user_id uuid;
  v_previous_actor uuid;
begin
  if not exists (select 1 from public.profiles where id = p_revoked_by and role = 'admin') then
    raise exception 'Only administrators can revoke invitations' using errcode = '42501';
  end if;

  select email into v_email from public.invitations where id = p_invitation_id;
  if v_email is null then
    raise exception 'Invitation not found' using errcode = 'P0002';
  end if;

  -- The same lock as sending, so a re-send and a revoke can't cross.
  perform pg_advisory_xact_lock(hashtext('green_leaf_invitation:' || v_email));
  select * into v_invitation from public.invitations where id = p_invitation_id for update;
  select id into v_user_id from auth.users where lower(email) = v_email;

  if v_invitation.revoked_at is not null then
    return v_user_id;
  end if;
  if v_invitation.accepted_at is not null then
    raise exception 'This invitation has been accepted, so it can''t be revoked' using errcode = '55000';
  end if;
  if v_invitation.expires_at <= now() then
    raise exception 'This invitation has expired, so it already grants nothing' using errcode = '55000';
  end if;

  v_previous_actor := audit.act_as(p_revoked_by);

  -- Records that must be kept, such as a review decision, keep the profile
  -- from being deleted; then nothing changes.
  if v_user_id is not null then
    begin
      delete from public.profiles where id = v_user_id;
    exception when foreign_key_violation then
      raise exception 'The invitee has already used their account, so the invitation can''t be revoked'
        using errcode = '55000';
    end;
  end if;

  update public.invitations set revoked_at = now() where id = p_invitation_id;

  perform audit.act_as(v_previous_actor);
  return v_user_id;
end;
$$;

revoke execute on function public.revoke_invitation(uuid, uuid) from public, anon, authenticated;
grant execute on function public.revoke_invitation(uuid, uuid) to service_role;

-- Undoing a failed send now restores revoked_at too, so a revoked invitation
-- whose re-send failed is revoked again, and keeps no profile. Otherwise
-- unchanged from 20261111224633_restore_invitation.sql; it takes one more
-- argument, so it's dropped and created again.
drop function public.restore_invitation(uuid, public.user_role, text, uuid, timestamptz, timestamptz);

create function public.restore_invitation(
  p_invitation_id uuid,
  p_role public.user_role,
  p_name text,
  p_invited_by uuid,
  p_expires_at timestamptz,
  p_accepted_at timestamptz,
  p_revoked_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  update public.invitations
  set role = p_role,
      name = p_name,
      invited_by = p_invited_by,
      expires_at = p_expires_at,
      accepted_at = p_accepted_at,
      revoked_at = p_revoked_at
  where id = p_invitation_id
  returning email into v_email;

  if v_email is null then
    return;
  end if;

  -- Back to revoked: any login the failed send made keeps no profile.
  if p_revoked_at is not null then
    delete from public.profiles p
    using auth.users u
    where u.id = p.id
      and lower(u.email) = v_email;
    return;
  end if;

  -- prepare_invitation allows a login for this email only when it's the
  -- earlier invitation's never-used one, so this is the profile it changed.
  update public.profiles p
  set role = p_role, name = p_name
  from auth.users u
  where u.id = p.id
    and lower(u.email) = v_email;
end;
$$;

revoke execute on function public.restore_invitation(uuid, public.user_role, text, uuid, timestamptz, timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function public.restore_invitation(uuid, public.user_role, text, uuid, timestamptz, timestamptz, timestamptz)
  to service_role;

-- The sign-up trigger: a revoked invitation creates no profile. Otherwise
-- unchanged from 20261117130000_audit_log.sql.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_name text := trim(new.raw_user_meta_data ->> 'name');
  user_role text := new.raw_user_meta_data ->> 'role';
  consent_version text := trim(new.raw_user_meta_data ->> 'consent_version');
  invited public.invitations;
  previous_actor uuid;
begin
  -- An invited reviewer or administrator. The invite-user Edge Function passes
  -- the invitation's id in the metadata. App users can't read invitations, so
  -- a public sign-up can't supply a matching id and take the invitation's role.
  -- (Supabase sets auth.users.invited_at only after this insert, so it can't be
  -- used instead.) The role and name come from the invitation, never the
  -- metadata, and invitees record no consent.
  if new.raw_user_meta_data ? 'invitation_id' then
    select * into invited from public.invitations
    where id::text = new.raw_user_meta_data ->> 'invitation_id'
      and email = lower(new.email)
      and accepted_at is null
      and revoked_at is null
      and expires_at > now();

    if invited.id is null then
      raise exception 'No pending invitation for this email';
    end if;

    previous_actor := audit.act_as(invited.invited_by);
    insert into public.profiles (id, name, role)
    values (new.id, invited.name, invited.role);
    perform audit.act_as(previous_actor);

    return new;
  end if;

  if user_name is null or user_name = '' then
    raise exception 'Sign-up requires a name';
  end if;

  -- The first administrator, from first-run setup. The lock makes
  -- simultaneous sign-ups wait for each other, so only one can become admin.
  -- Administrators run the pilot rather than take part, so they record no consent.
  if user_role = 'admin' then
    perform pg_advisory_xact_lock(hashtext('green_leaf_administrators'));

    if exists (select 1 from public.profiles where role = 'admin') then
      raise exception 'An administrator already exists';
    end if;

    previous_actor := audit.act_as(new.id);
    insert into public.profiles (id, name, role)
    values (new.id, user_name, 'admin');
    perform audit.act_as(previous_actor);

    return new;
  end if;

  -- Public sign-up can create only these two roles; reviewers and other
  -- admins come from invitations.
  if user_role is null or user_role not in ('farm', 'community_member') then
    raise exception 'Sign-up role must be farm or community_member';
  end if;

  if consent_version is null or consent_version = '' then
    raise exception 'Sign-up requires a consent version';
  end if;

  previous_actor := audit.act_as(new.id);
  insert into public.profiles (id, name, role)
  values (new.id, user_name, user_role::public.user_role);

  insert into public.consents (profile_id, type, version, granted_at)
  values (new.id, 'data_collection_consent', consent_version, now());
  perform audit.act_as(previous_actor);

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Sending: a revoked invitation can be sent again, like an expired one,
-- which clears revoked_at. Otherwise unchanged from
-- 20261117130000_audit_log.sql.
create or replace function public.prepare_invitation(
  p_email text,
  p_role public.user_role,
  p_name text,
  p_invited_by uuid
)
returns public.invitations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(p_email));
  v_name text := btrim(p_name);
  v_invitation public.invitations;
  v_user_id uuid;
  v_previous_actor uuid;
begin
  if not exists (select 1 from public.profiles where id = p_invited_by and role = 'admin') then
    raise exception 'Only administrators can send invitations' using errcode = '42501';
  end if;

  if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+$' then
    raise exception 'A valid email address is required' using errcode = '22023';
  end if;
  if p_role is null or p_role not in ('reviewer', 'admin') then
    raise exception 'Invitations are only for reviewers and administrators' using errcode = '22023';
  end if;
  if v_name is null or v_name = '' then
    raise exception 'An invitation requires a name' using errcode = '22023';
  end if;

  -- One invitation request per email at a time.
  perform pg_advisory_xact_lock(hashtext('green_leaf_invitation:' || v_email));

  select * into v_invitation from public.invitations where email = v_email for update;
  select id into v_user_id from auth.users where lower(email) = v_email;

  if v_invitation.id is not null
    and v_invitation.accepted_at is null
    and v_invitation.revoked_at is null
    and v_invitation.expires_at > now() then
    raise exception 'This email already has a pending invitation' using errcode = '23505';
  end if;

  -- A login is only allowed here if it's an expired invitation's never-used
  -- login, which Supabase reuses for the new link.
  if v_user_id is not null
    and (v_invitation.id is null or v_invitation.accepted_at is not null) then
    raise exception 'This email already has an account' using errcode = '23505';
  end if;

  v_previous_actor := audit.act_as(p_invited_by);

  if v_invitation.id is null then
    insert into public.invitations (email, role, name, invited_by, expires_at)
    values (v_email, p_role, v_name, p_invited_by, now() + interval '24 hours')
    returning * into v_invitation;
  else
    -- Re-sending an expired or revoked invitation, or one whose account was
    -- deleted.
    update public.invitations
    set role = p_role,
        name = v_name,
        invited_by = p_invited_by,
        expires_at = now() + interval '24 hours',
        accepted_at = null,
        revoked_at = null
    where id = v_invitation.id
    returning * into v_invitation;
  end if;

  -- On a re-send, Supabase reuses the existing login and the sign-up trigger
  -- doesn't run again, so update the profile it created the first time. A
  -- revoked invitation's login whose deletion didn't finish has no profile,
  -- so it gets one again.
  if v_user_id is not null then
    insert into public.profiles (id, name, role)
    values (v_user_id, v_name, p_role)
    on conflict (id) do update set role = excluded.role, name = excluded.name;
  end if;

  perform audit.act_as(v_previous_actor);
  return v_invitation;
end;
$$;

-- Accepting refuses a revoked invitation. Otherwise unchanged from
-- 20261027151509_invitation_functions.sql.
create or replace function public.complete_invitation()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.invitations
  set accepted_at = now()
  where accepted_at is null
    and revoked_at is null
    and email = (select lower(email) from auth.users where id = (select auth.uid()));
end;
$$;

-- A revoked invitation leaves nothing to accept. Otherwise unchanged from
-- 20261027151509_invitation_functions.sql.
create or replace function public.invitation_pending()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.invitations
    where accepted_at is null
      and revoked_at is null
      and email = (select lower(email) from auth.users where id = (select auth.uid()))
  );
$$;

-- Listing users (entry 8.1) now shows revoked invitations as revoked.
-- Otherwise unchanged from 20261117190000_admin_users.sql.
create or replace function public.admin_users(
  p_search text default null,
  p_role public.user_role default null,
  p_status text default null,
  p_limit integer default 11,
  p_after_name text default null,
  p_after_id uuid default null
)
returns table (
  id uuid,
  profile_id uuid,
  invitation_id uuid,
  name text,
  person_name text,
  farm_name text,
  email text,
  role public.user_role,
  status text,
  since timestamptz,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  search_text text := nullif(lower(btrim(p_search)), '');
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') then
    raise exception 'Administrator account required' using errcode = '42501';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 101 then
    raise exception 'The page size must be from 1 to 101' using errcode = '22023';
  end if;
  if (p_after_name is null) <> (p_after_id is null) then
    raise exception 'A page cursor needs both name and id' using errcode = '22023';
  end if;
  if char_length(search_text) > 100 then
    raise exception 'Search for at most 100 characters' using errcode = '22023';
  end if;
  if p_status is not null and p_status not in ('active', 'invited', 'invitation_expired', 'revoked') then
    raise exception 'Unknown status' using errcode = '22023';
  end if;

  return query
  with everyone as (
    -- Accounts, with their invitation if they had one.
    select p.id as row_id, p.id as account_id, i.id as invite_id,
      coalesce(nullif(btrim(f.farm_name), ''), p.name) as shown_name,
      p.name as person, f.farm_name as farm, lower(u.email::text) as address, p.role as account_role,
      case
        when i.id is null or i.accepted_at is not null then 'active'
        when i.expires_at > now() then 'invited'
        else 'invitation_expired'
      end as account_status,
      case when i.id is not null and i.accepted_at is null then i.updated_at else p.created_at end as since_at
    from public.profiles p
    join auth.users u on u.id = p.id
    left join public.invitations i on i.email = lower(u.email::text)
    left join public.farms f on f.profile_id = p.id
    union all
    -- Invitations not accepted that have no account: revoked ones, whose
    -- profile revoking deleted, and open ones whose login no longer exists.
    -- A revoked one's date is when it was revoked, its last change.
    select i.id, null, i.id, i.name, i.name, null, i.email, i.role,
      case
        when i.revoked_at is not null then 'revoked'
        when i.expires_at > now() then 'invited'
        else 'invitation_expired'
      end,
      i.updated_at
    from public.invitations i
    where i.accepted_at is null
      and not exists (
        select 1 from public.profiles p join auth.users u on u.id = p.id
        where lower(u.email::text) = i.email
      )
  ),
  matching as (
    select e.* from everyone e
    where (p_role is null or e.account_role = p_role)
      and (p_status is null or e.account_status = p_status)
      and (search_text is null
        or position(search_text in lower(concat_ws(' ', e.person, e.farm, e.address))) > 0)
  ),
  counted as (
    select m.*, count(*) over () as matched from matching m
  )
  select c.row_id, c.account_id, c.invite_id, c.shown_name, c.person, c.farm, c.address,
    c.account_role, c.account_status, c.since_at, c.matched
  from counted c
  where p_after_id is null or (c.shown_name, c.row_id) > (p_after_name, p_after_id)
  order by c.shown_name, c.row_id
  limit p_limit;
end;
$$;
