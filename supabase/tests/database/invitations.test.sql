-- Invitations: prepare_invitation's rules, the sign-up trigger's invitation
-- case, accepting, re-sending, and who can reach any of it (docs/api.md
-- §6.10 and §6.11, docs/data-model.md).
-- Inserting into auth.users with an invitation_id in the metadata stands in
-- for Supabase creating the invitee's login through generateLink.
begin;
create extension if not exists pgtap with schema extensions;
select plan(33);

-- The sending admin, and a community member who isn't an admin. The admin is
-- promoted directly, so this works whether or not seed data has an admin.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'sender@example.com',
   '{"name": "Sender", "role": "community_member", "consent_version": "consent-disclosures-v1"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'member@example.com',
   '{"name": "Member", "role": "community_member", "consent_version": "consent-disclosures-v1"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';

-- A new invitation
select lives_ok(
  $$select public.prepare_invitation('  Pat@Example.com ', 'reviewer', ' Pat Reviewer ', '00000000-0000-0000-0000-0000000000a1')$$,
  'an admin can prepare an invitation'
);
select is(
  (select email || ' / ' || name from public.invitations where email = 'pat@example.com'),
  'pat@example.com / Pat Reviewer', 'the email is lowercased and trimmed, and the name trimmed'
);
select ok(
  (select expires_at between now() + interval '23 hours' and now() + interval '25 hours'
   from public.invitations where email = 'pat@example.com'),
  'the invitation expires in 24 hours'
);

-- Supabase creates the invitee's login
select lives_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values (
    '00000000-0000-0000-0000-0000000000b1', 'pat@example.com',
    jsonb_build_object('invitation_id', (select id::text from public.invitations where email = 'pat@example.com'),
                       'role', 'admin', 'name', 'Ignored'))$$,
  'the invitee''s login is created'
);
select is(
  (select role::text || ' / ' || name from public.profiles where id = '00000000-0000-0000-0000-0000000000b1'),
  'reviewer / Pat Reviewer', 'the profile takes the invitation''s role and name, not the metadata''s'
);
select is(
  (select count(*)::int from public.consents where profile_id = '00000000-0000-0000-0000-0000000000b1'),
  0, 'invitees record no consent'
);

-- prepare_invitation's rules
select throws_ok(
  $$select public.prepare_invitation('pat@example.com', 'reviewer', 'Pat', '00000000-0000-0000-0000-0000000000a1')$$,
  '23505', 'This email already has a pending invitation', 'a pending invitation can''t be duplicated'
);
select throws_ok(
  $$select public.prepare_invitation('member@example.com', 'reviewer', 'Member', '00000000-0000-0000-0000-0000000000a1')$$,
  '23505', 'This email already has an account', 'an email with an account can''t be invited'
);
select throws_ok(
  $$select public.prepare_invitation('x@example.com', 'reviewer', 'X', '00000000-0000-0000-0000-0000000000c1')$$,
  '42501', 'Only administrators can send invitations', 'a non-admin can''t send an invitation'
);
select throws_ok(
  $$select public.prepare_invitation('x@example.com', 'farm', 'X', '00000000-0000-0000-0000-0000000000a1')$$,
  '22023', 'Invitations are only for reviewers and administrators', 'only reviewer and admin roles can be invited'
);
select throws_ok(
  $$select public.prepare_invitation('x@example.com', 'reviewer', '   ', '00000000-0000-0000-0000-0000000000a1')$$,
  '22023', 'An invitation requires a name', 'an invitation needs a name'
);
select throws_ok(
  $$select public.prepare_invitation('not-an-email', 'reviewer', 'X', '00000000-0000-0000-0000-0000000000a1')$$,
  '22023', 'A valid email address is required', 'an invitation needs a valid email'
);

-- The trigger only takes an invitation's role with its matching id
select public.prepare_invitation('later@example.com', 'admin', 'Later Admin', '00000000-0000-0000-0000-0000000000a1');

select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values (
    '00000000-0000-0000-0000-0000000000d1', 'later@example.com',
    '{"invitation_id": "00000000-0000-0000-0000-000000000000"}')$$,
  'P0001', 'No pending invitation for this email', 'a made-up invitation id is rejected'
);
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values (
    '00000000-0000-0000-0000-0000000000d2', 'someone-else@example.com',
    jsonb_build_object('invitation_id', (select id::text from public.invitations where email = 'later@example.com')))$$,
  'P0001', 'No pending invitation for this email', 'another email can''t use a real invitation''s id'
);
insert into auth.users (id, email, raw_user_meta_data) values (
  '00000000-0000-0000-0000-0000000000d3', 'later@example.com',
  '{"name": "Self Signup", "role": "community_member", "consent_version": "consent-disclosures-v1"}'
);
select is(
  (select role::text from public.profiles where id = '00000000-0000-0000-0000-0000000000d3'),
  'community_member', 'a public sign-up with an invited email gets public rules, not the invitation''s role'
);

-- Accepting, as the invitee and as someone else
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-0000-0000-0000000000c1", "role": "authenticated"}', true);
select is(public.invitation_pending(), false, 'a user with no invitation has nothing pending');
select lives_ok('select public.complete_invitation()', 'complete_invitation runs for a user with no invitation');

reset role;
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-0000-0000-0000000000b1", "role": "authenticated"}', true);
set local role authenticated;
select is(public.invitation_pending(), true, 'the invitee has a pending invitation');
select lives_ok('select public.complete_invitation()', 'the invitee can complete their invitation');
select is(public.invitation_pending(), false, 'nothing is pending after completing');

reset role;
select ok(
  (select accepted_at is not null from public.invitations where email = 'pat@example.com'),
  'completing sets accepted_at, and only on the caller''s invitation'
);
create temporary table first_acceptance as
  select accepted_at from public.invitations where email = 'pat@example.com';

select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-0000-0000-0000000000b1", "role": "authenticated"}', true);
set local role authenticated;
select public.complete_invitation();
reset role;
select is(
  (select accepted_at from public.invitations where email = 'pat@example.com'),
  (select accepted_at from first_acceptance), 'completing again changes nothing'
);

-- Re-sending
select throws_ok(
  $$select public.prepare_invitation('pat@example.com', 'reviewer', 'Pat', '00000000-0000-0000-0000-0000000000a1')$$,
  '23505', 'This email already has an account', 'an accepted invitee can''t be invited again'
);

select public.prepare_invitation('resend@example.com', 'reviewer', 'First Name', '00000000-0000-0000-0000-0000000000a1');
insert into auth.users (id, email, raw_user_meta_data) values (
  '00000000-0000-0000-0000-0000000000e1', 'resend@example.com',
  jsonb_build_object('invitation_id', (select id::text from public.invitations where email = 'resend@example.com'))
);
update public.invitations set expires_at = now() - interval '1 hour' where email = 'resend@example.com';

select lives_ok(
  $$select public.prepare_invitation('resend@example.com', 'admin', 'Second Name', '00000000-0000-0000-0000-0000000000a1')$$,
  'an expired invitation can be re-sent'
);
select is(
  (select role::text || ' / ' || name from public.profiles where id = '00000000-0000-0000-0000-0000000000e1'),
  'admin / Second Name', 'a re-send updates the existing profile''s role and name'
);
select ok(
  (select expires_at > now() from public.invitations where email = 'resend@example.com'),
  'a re-send restarts the 24 hours'
);

delete from auth.users where id = '00000000-0000-0000-0000-0000000000b1';
select lives_ok(
  $$select public.prepare_invitation('pat@example.com', 'reviewer', 'Pat Again', '00000000-0000-0000-0000-0000000000a1')$$,
  'an accepted invitee whose account was deleted can be invited again'
);
select ok(
  (select accepted_at is null and name = 'Pat Again' from public.invitations where email = 'pat@example.com'),
  'the re-invitation is pending again'
);

-- Who can reach the table and functions
set local role authenticated;
select throws_ok('select count(*) from public.invitations', '42501', null, 'signed-in users can''t read invitations');
reset role;
select ok(not has_function_privilege('authenticated', 'public.prepare_invitation(text, public.user_role, text, uuid)', 'execute'),
  'signed-in users can''t call prepare_invitation');
select ok(not has_function_privilege('anon', 'public.prepare_invitation(text, public.user_role, text, uuid)', 'execute'),
  'anonymous users can''t call prepare_invitation');
select ok(has_function_privilege('service_role', 'public.prepare_invitation(text, public.user_role, text, uuid)', 'execute'),
  'the Edge Function''s secret-key role can call prepare_invitation');
select ok(
  not has_function_privilege('anon', 'public.complete_invitation()', 'execute')
  and not has_function_privilege('anon', 'public.invitation_pending()', 'execute'),
  'anonymous users can''t call complete_invitation or invitation_pending'
);

select * from finish();
rollback;
