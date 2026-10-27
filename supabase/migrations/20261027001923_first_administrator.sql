-- First-run administrator setup (docs/api.md §3 and §6.1, docs/security.md):
-- the sign-up trigger accepts the admin role only while no administrator
-- exists, and the last administrator can't be deleted or demoted, so the
-- first-run window can't reopen.

-- Whether any administrator exists, so the app knows whether to show first-run
-- setup. Anyone can call it; it reveals only true or false, and security isn't
-- based on it.
create function public.admin_exists()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where role = 'admin');
$$;

grant execute on function public.admin_exists() to anon, authenticated;

-- Replaces the sign-up trigger function from create_signup_trigger, adding
-- the first-administrator case.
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
begin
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

-- Stops the last administrator from being deleted or demoted. It runs with
-- full privileges so it sees every profile, and it takes the same lock as
-- sign-up, so two administrators can't remove each other at the same time.
create function public.protect_last_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin') then
    perform pg_advisory_xact_lock(hashtext('green_leaf_administrators'));

    if not exists (
      select 1 from public.profiles where role = 'admin' and id <> old.id
    ) then
      raise exception 'The last administrator can''t be removed';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke execute on function public.protect_last_admin() from public, anon, authenticated;

create trigger profiles_protect_last_admin
  before update of role or delete on public.profiles
  for each row execute function public.protect_last_admin();
