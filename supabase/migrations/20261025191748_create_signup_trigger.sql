-- Creates each new user's profile and data-collection consent at sign-up,
-- as specified in docs/api.md §6.1. Runs in the same transaction as the Auth
-- user, so an invalid sign-up leaves neither a login nor a profile.

create function public.handle_new_user()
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
  -- Public sign-up can create only these two roles; reviewers and admins
  -- come from invitations or first-run setup.
  if user_role is null or user_role not in ('farm', 'community_member') then
    raise exception 'Sign-up role must be farm or community_member';
  end if;

  if user_name is null or user_name = '' then
    raise exception 'Sign-up requires a name';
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

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Supabase grants execute on new public functions by default; app users
-- must not call this directly. The trigger still fires without the grant.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
