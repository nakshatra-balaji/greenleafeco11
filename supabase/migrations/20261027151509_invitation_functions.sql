-- Invitation rules and the sign-up trigger's invitation case (docs/api.md
-- §6.10 and §6.11, docs/data-model.md). The invite-user Edge Function calls
-- prepare_invitation, then asks Supabase for an invitation link, passing the
-- invitation's id as user metadata; the invitee later sets a password and
-- calls complete_invitation.

-- Checks and records an invitation before Supabase creates its link. Called
-- only by the invite-user Edge Function, with the secret key. Errors use
-- SQLSTATEs the function maps to the application error model:
--   42501 the sender isn't an administrator (FORBIDDEN)
--   22023 invalid email, role, or name (VALIDATION_FAILED)
--   23505 the email has a pending invitation or an account (CONFLICT)
create function public.prepare_invitation(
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
    and v_invitation.expires_at > now() then
    raise exception 'This email already has a pending invitation' using errcode = '23505';
  end if;

  -- A login is only allowed here if it's an expired invitation's never-used
  -- login, which Supabase reuses for the new link.
  if v_user_id is not null
    and (v_invitation.id is null or v_invitation.accepted_at is not null) then
    raise exception 'This email already has an account' using errcode = '23505';
  end if;

  if v_invitation.id is null then
    insert into public.invitations (email, role, name, invited_by, expires_at)
    values (v_email, p_role, v_name, p_invited_by, now() + interval '24 hours')
    returning * into v_invitation;
  else
    -- Re-sending an expired invitation, or one whose account was deleted.
    update public.invitations
    set role = p_role,
        name = v_name,
        invited_by = p_invited_by,
        expires_at = now() + interval '24 hours',
        accepted_at = null
    where id = v_invitation.id
    returning * into v_invitation;
  end if;

  -- On a re-send, Supabase reuses the existing login and the sign-up trigger
  -- doesn't run again, so update the profile it created the first time.
  if v_user_id is not null then
    update public.profiles set role = p_role, name = v_name where id = v_user_id;
  end if;

  return v_invitation;
end;
$$;

revoke execute on function public.prepare_invitation(text, public.user_role, text, uuid)
  from public, anon, authenticated;
grant execute on function public.prepare_invitation(text, public.user_role, text, uuid)
  to service_role;

-- Marks the signed-in invitee's invitation accepted, after they've set a
-- password. Safe to call again.
create function public.complete_invitation()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.invitations
  set accepted_at = now()
  where accepted_at is null
    and email = (select lower(email) from auth.users where id = (select auth.uid()));
end;
$$;

revoke execute on function public.complete_invitation() from public, anon;
grant execute on function public.complete_invitation() to authenticated;

-- Whether the signed-in user still has to finish accepting an invitation.
-- Reveals nothing about anyone else.
create function public.invitation_pending()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.invitations
    where accepted_at is null
      and email = (select lower(email) from auth.users where id = (select auth.uid()))
  );
$$;

revoke execute on function public.invitation_pending() from public, anon;
grant execute on function public.invitation_pending() to authenticated;

-- Replaces the sign-up trigger function from first_administrator, adding the
-- invitation case.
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
      and expires_at > now();

    if invited.id is null then
      raise exception 'No pending invitation for this email';
    end if;

    insert into public.profiles (id, name, role)
    values (new.id, invited.name, invited.role);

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

    insert into public.profiles (id, name, role)
    values (new.id, user_name, 'admin');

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

  insert into public.profiles (id, name, role)
  values (new.id, user_name, user_role::public.user_role);

  insert into public.consents (profile_id, type, version, granted_at)
  values (new.id, 'data_collection_consent', consent_version, now());

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
