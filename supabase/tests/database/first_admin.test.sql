-- First-run administrator setup: the first admin can sign up while no admin
-- exists, records no consent, and a second admin sign-up is rejected; the last
-- admin can't be deleted or demoted (docs/api.md §3 and §6.1, docs/security.md).
-- Two simultaneous sign-ups can't be tested here, since pgTAP runs in a single
-- session; that's checked by hand with two sessions.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

-- Start with no administrators, even if seed data created one. The last-admin
-- rule would block this, so it's switched off just for the cleanup. Everything
-- is rolled back at the end.
alter table public.profiles disable trigger profiles_protect_last_admin;
delete from auth.users where id in (select id from public.profiles where role = 'admin');
alter table public.profiles enable trigger profiles_protect_last_admin;

select is(public.admin_exists(), false, 'admin_exists() is false when there is no admin');
select function_returns('public', 'admin_exists', 'boolean', 'admin_exists() returns only true or false');

select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000a0', 'noname@example.com',
    '{"role": "admin"}')$$,
  'P0001', 'Sign-up requires a name', 'the first admin still needs a name'
);

-- The first admin, with no consent version
select lives_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000a1', 'admin@example.com',
    '{"name": "First Admin", "role": "admin"}')$$,
  'the first admin can sign up without a consent version'
);
select is(
  (select role::text from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'),
  'admin', 'the first admin has the admin role'
);
select is(
  (select count(*)::int from public.consents where profile_id = '00000000-0000-0000-0000-0000000000a1'),
  0, 'the first admin records no consent'
);
select is(public.admin_exists(), true, 'admin_exists() is true once an admin exists');

-- A second admin sign-up
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000a2', 'admin2@example.com',
    '{"name": "Second Admin", "role": "admin"}')$$,
  'P0001', 'An administrator already exists', 'a second admin sign-up is rejected'
);
select is(
  (select count(*)::int from auth.users where id = '00000000-0000-0000-0000-0000000000a2'),
  0, 'the rejected admin sign-up leaves no login'
);

-- admin_exists() is callable without signing in
set local role anon;
select is(public.admin_exists(), true, 'anonymous users can call admin_exists()');
reset role;

-- The last admin can't be removed
select throws_ok(
  $$update public.profiles set role = 'community_member' where id = '00000000-0000-0000-0000-0000000000a1'$$,
  'P0001', 'The last administrator can''t be removed', 'the last admin can''t be demoted'
);
select throws_ok(
  $$delete from auth.users where id = '00000000-0000-0000-0000-0000000000a1'$$,
  'P0001', 'The last administrator can''t be removed', 'the last admin''s login can''t be deleted'
);

-- With a second admin, one of them can be demoted, but not both
insert into auth.users (id, email, raw_user_meta_data) values (
  '00000000-0000-0000-0000-0000000000a3', 'promoted@example.com',
  '{"name": "Promoted Admin", "role": "community_member", "consent_version": "consent-disclosures-v1"}'
);
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a3';

select lives_ok(
  $$update public.profiles set role = 'community_member' where id = '00000000-0000-0000-0000-0000000000a1'$$,
  'an admin can be demoted while another admin remains'
);
select throws_ok(
  $$update public.profiles set role = 'community_member' where id = '00000000-0000-0000-0000-0000000000a3'$$,
  'P0001', 'The last administrator can''t be removed', 'the remaining admin can''t be demoted'
);

select * from finish();
rollback;
