-- Sign-up trigger: creating an Auth user creates its profile and consent,
-- and invalid sign-up metadata fails the whole sign-up (docs/api.md §6.1).
-- Inserting into auth.users here fires the trigger the same way Supabase Auth does.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

select has_trigger('auth', 'users', 'on_auth_user_created', 'sign-up trigger exists on auth.users');

-- Valid farm sign-up
insert into auth.users (id, email, raw_user_meta_data) values (
  '00000000-0000-0000-0000-000000000001', 'farm@example.com',
  '{"name": "  Farm Owner  ", "role": "farm", "consent_version": "2026-10-v1"}'
);

select is(
  (select name from public.profiles where id = '00000000-0000-0000-0000-000000000001'),
  'Farm Owner', 'farm profile is created with the trimmed name'
);
select is(
  (select role::text from public.profiles where id = '00000000-0000-0000-0000-000000000001'),
  'farm', 'farm profile has the farm role'
);
select is(
  (select count(*)::int from public.consents where profile_id = '00000000-0000-0000-0000-000000000001'),
  1, 'farm sign-up creates exactly one consent'
);
select ok(
  exists (
    select 1 from public.consents
    where profile_id = '00000000-0000-0000-0000-000000000001'
      and type = 'data_collection_consent'
      and version = '2026-10-v1'
      and granted_at is not null
  ),
  'consent records the type, version, and grant time'
);

-- Valid community member sign-up
insert into auth.users (id, email, raw_user_meta_data) values (
  '00000000-0000-0000-0000-000000000002', 'member@example.com',
  '{"name": "Member", "role": "community_member", "consent_version": "2026-10-v1"}'
);

select is(
  (select role::text from public.profiles where id = '00000000-0000-0000-0000-000000000002'),
  'community_member', 'community member profile has the community_member role'
);

-- Invalid sign-ups
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-000000000011', 'x1@example.com',
    '{"name": "X", "role": "reviewer", "consent_version": "v1"}')$$,
  'P0001', 'Sign-up role must be farm or community_member', 'reviewer role is rejected'
);
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-000000000012', 'x2@example.com',
    '{"name": "X", "role": "admin", "consent_version": "v1"}')$$,
  'P0001', 'Sign-up role must be farm or community_member', 'admin role is rejected'
);
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-000000000013', 'x3@example.com',
    '{"name": "X", "consent_version": "v1"}')$$,
  'P0001', 'Sign-up role must be farm or community_member', 'missing role is rejected'
);
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-000000000014', 'x4@example.com',
    '{"name": "X", "role": "superuser", "consent_version": "v1"}')$$,
  'P0001', 'Sign-up role must be farm or community_member', 'unknown role is rejected'
);
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-000000000015', 'x5@example.com',
    '{"role": "farm", "consent_version": "v1"}')$$,
  'P0001', 'Sign-up requires a name', 'missing name is rejected'
);
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-000000000016', 'x6@example.com',
    '{"name": "   ", "role": "farm", "consent_version": "v1"}')$$,
  'P0001', 'Sign-up requires a name', 'blank name is rejected'
);
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-000000000017', 'x7@example.com',
    '{"name": "X", "role": "farm"}')$$,
  'P0001', 'Sign-up requires a consent version', 'missing consent version is rejected'
);

select is(
  (select count(*)::int from auth.users where id::text like '00000000-0000-0000-0000-00000000001_')
    + (select count(*)::int from public.profiles where id::text like '00000000-0000-0000-0000-00000000001_'),
  0, 'rejected sign-ups leave no login and no profile'
);

-- App users cannot call the trigger function directly
select ok(
  not has_function_privilege('anon', 'public.handle_new_user()', 'execute'),
  'anon cannot execute handle_new_user'
);
select ok(
  not has_function_privilege('authenticated', 'public.handle_new_user()', 'execute'),
  'authenticated cannot execute handle_new_user'
);

select * from finish();
rollback;
