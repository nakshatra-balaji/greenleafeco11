-- Access rules for profiles and consents: users reach only their own rows and
-- can change only their own name; anonymous users see nothing (docs/api.md §4).
-- Tests act as a signed-in user by switching to the authenticated role and
-- setting the user's id in the JWT claims, which is what auth.uid() reads.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

-- Two users, created through the sign-up trigger
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.com',
   '{"name": "Alice Farmer", "role": "farm", "consent_version": "consent-disclosures-v1"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.com',
   '{"name": "Bob Member", "role": "community_member", "consent_version": "consent-disclosures-v1"}');

-- Signed in as Alice
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);

select results_eq(
  'select id from public.profiles',
  $$values ('00000000-0000-0000-0000-00000000000a'::uuid)$$,
  'a user sees only their own profile'
);
select results_eq(
  'select profile_id from public.consents',
  $$values ('00000000-0000-0000-0000-00000000000a'::uuid)$$,
  'a user sees only their own consents'
);

select lives_ok(
  $$update public.profiles set name = 'Alice Updated' where id = '00000000-0000-0000-0000-00000000000a'$$,
  'a user can update their own name'
);
select is(
  (select name from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'Alice Updated', 'the name change is saved'
);
select throws_ok(
  $$update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'a user cannot change their own role'
);
select throws_ok(
  $$update public.profiles set name = '   ' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'a user cannot set a blank name'
);
select lives_ok(
  $$update public.profiles set name = 'Hacked' where id = '00000000-0000-0000-0000-00000000000b'$$,
  'updating another user''s profile runs but matches no rows (checked below)'
);
select throws_ok(
  $$insert into public.profiles (id, name, role) values ('00000000-0000-0000-0000-00000000000c', 'Mallory', 'admin')$$,
  '42501', null, 'a user cannot insert a profile'
);
select lives_ok(
  $$delete from public.profiles where id = '00000000-0000-0000-0000-00000000000a'$$,
  'deleting a profile runs but matches no rows (checked below)'
);
select throws_ok(
  $$insert into public.consents (profile_id, type, version, granted_at)
    values ('00000000-0000-0000-0000-00000000000a', 'data_collection_consent', 'v2', now())$$,
  '42501', null, 'a user cannot insert a consent'
);
select lives_ok(
  $$update public.consents set version = 'changed' where profile_id = '00000000-0000-0000-0000-00000000000a'$$,
  'updating a consent runs but matches no rows (checked below)'
);

-- Anonymous
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;

select is((select count(*)::int from public.profiles), 0, 'anonymous users see no profiles');
select is((select count(*)::int from public.consents), 0, 'anonymous users see no consents');

-- Back to full privileges to check what actually changed
reset role;

select is(
  (select name from public.profiles where id = '00000000-0000-0000-0000-00000000000b'),
  'Bob Member', 'another user''s profile was not changed'
);
select ok(
  exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'a user cannot delete their own profile'
);
select is(
  (select version from public.consents where profile_id = '00000000-0000-0000-0000-00000000000a'),
  'consent-disclosures-v1', 'a user cannot change their consent'
);
select throws_ok(
  $$insert into public.consents (profile_id, type, version, granted_at)
    values ('00000000-0000-0000-0000-00000000000b', 'data_collection_consent', '  ', now())$$,
  '23514', null, 'a blank consent version is rejected'
);

-- Deleting the login deletes the profile and its consents
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';

select is(
  (select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  0, 'deleting a login deletes its profile'
);
select is(
  (select count(*)::int from public.consents where profile_id = '00000000-0000-0000-0000-00000000000a'),
  0, 'deleting a login deletes its consents'
);

select * from finish();
rollback;
