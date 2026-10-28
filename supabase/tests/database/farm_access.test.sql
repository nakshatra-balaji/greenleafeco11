-- Access rules for farms: a farm user creates one farm for themselves, reaches
-- only their own farm, and edits only its editable fields; other roles and
-- anonymous users get nothing (docs/api.md §6.1).
-- Tests act as a signed-in user by switching to the authenticated role and
-- setting the user's id in the JWT claims, which is what auth.uid() reads.
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

-- Users, created through the sign-up trigger: Alice and Dana are farm users
-- without farms yet, Bob is a farm user with a farm, Carol is a community member.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.com',
   '{"name": "Alice", "role": "farm", "consent_version": "consent-disclosures-v1"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.com',
   '{"name": "Bob", "role": "farm", "consent_version": "consent-disclosures-v1"}'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.com',
   '{"name": "Carol", "role": "community_member", "consent_version": "consent-disclosures-v1"}'),
  ('00000000-0000-0000-0000-00000000000d', 'dana@example.com',
   '{"name": "Dana", "role": "farm", "consent_version": "consent-disclosures-v1"}');

insert into public.farms (profile_id, farm_name)
values ('00000000-0000-0000-0000-00000000000b', 'Bob''s Farm');

-- Signed in as Alice, a farm user
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);

select lives_ok(
  $$insert into public.farms (profile_id, farm_name, contact_person, contact_phone, contact_email)
    values ('00000000-0000-0000-0000-00000000000a', 'Alice''s Farm', 'Alice', '555-0100', 'alice@example.com')$$,
  'a farm user can create their own farm with the name and contact fields'
);
select results_eq(
  'select farm_name from public.farms',
  $$values ('Alice''s Farm')$$,
  'a farm user sees only their own farm'
);
select throws_ok(
  $$insert into public.farms (profile_id, farm_name) values ('00000000-0000-0000-0000-00000000000a', 'Second Farm')$$,
  '23505', null, 'a farm user cannot create a second farm'
);
select throws_ok(
  $$insert into public.farms (profile_id, farm_name) values ('00000000-0000-0000-0000-00000000000d', 'Dana''s Farm')$$,
  '42501', null, 'a farm user cannot create a farm for someone else'
);
select throws_ok(
  $$insert into public.farms (profile_id, farm_name, listed_status) values ('00000000-0000-0000-0000-00000000000a', 'Listed', true)$$,
  '42501', null, 'a farm cannot be created already listed'
);
select throws_ok(
  $$insert into public.farms (profile_id, farm_name, approval_status) values ('00000000-0000-0000-0000-00000000000a', 'Approved', true)$$,
  '42501', null, 'a farm cannot be created already approved'
);

select lives_ok(
  $$update public.farms set description = 'Regenerative vegetables', address_city = 'Springfield'
    where profile_id = '00000000-0000-0000-0000-00000000000a'$$,
  'a farm user can update their farm''s editable fields'
);
select is(
  (select description || ' / ' || address_city from public.farms where profile_id = '00000000-0000-0000-0000-00000000000a'),
  'Regenerative vegetables / Springfield', 'the edits are saved'
);
select throws_ok(
  $$update public.farms set approval_status = true where profile_id = '00000000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'a farm user cannot approve their farm'
);
select throws_ok(
  $$update public.farms set listed_status = true where profile_id = '00000000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'a farm user cannot list their farm'
);
select throws_ok(
  $$update public.farms set setup_at = now() where profile_id = '00000000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'a farm user cannot set setup_at'
);
select throws_ok(
  $$update public.farms set profile_id = '00000000-0000-0000-0000-00000000000d' where profile_id = '00000000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'a farm user cannot move their farm to another profile'
);
select throws_ok(
  $$update public.farms set farm_name = '  ' where profile_id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'a farm user cannot set a blank farm name'
);
select lives_ok(
  $$update public.farms set farm_name = 'Hacked' where profile_id = '00000000-0000-0000-0000-00000000000b'$$,
  'updating another user''s farm runs but matches no rows (checked below)'
);
select lives_ok(
  $$delete from public.farms where profile_id = '00000000-0000-0000-0000-00000000000a'$$,
  'deleting a farm runs but matches no rows (checked below)'
);

-- Signed in as Carol, a community member
reset role;
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$insert into public.farms (profile_id, farm_name) values ('00000000-0000-0000-0000-00000000000c', 'Carol''s Farm')$$,
  '42501', null, 'a community member cannot create a farm'
);
select is((select count(*)::int from public.farms), 0, 'a community member sees no farms');

-- Anonymous
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;

select is((select count(*)::int from public.farms), 0, 'anonymous users see no farms');
select throws_ok(
  $$insert into public.farms (profile_id, farm_name) values ('00000000-0000-0000-0000-00000000000d', 'Anon Farm')$$,
  '42501', null, 'anonymous users cannot create a farm'
);

-- Back to full privileges to check what actually changed
reset role;

select is(
  (select farm_name from public.farms where profile_id = '00000000-0000-0000-0000-00000000000b'),
  'Bob''s Farm', 'another user''s farm was not changed'
);
select ok(
  exists (select 1 from public.farms where profile_id = '00000000-0000-0000-0000-00000000000a'),
  'a farm user cannot delete their farm'
);

-- Deleting the login deletes the farm
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';

select is(
  (select count(*)::int from public.farms where profile_id = '00000000-0000-0000-0000-00000000000a'),
  0, 'deleting a login deletes its farm'
);

select * from finish();
rollback;
