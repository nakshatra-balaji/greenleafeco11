-- restore_invitation: undoing a failed re-send puts back the earlier
-- invitation and the never-used login's role and name, and only the server
-- can call it (docs/api.md §6.10).
-- Inserting into auth.users with an invitation_id in the metadata stands in
-- for Supabase creating the invitee's login.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- The sending admin, promoted directly so this works with or without seed data.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000e1aa1', 'restore-sender@example.com',
   '{"name": "Sender", "role": "community_member", "consent_version": "consent-disclosures-v1"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000e1aa1';

-- A reviewer invitation whose login was created but never used, and which
-- has since expired.
select public.prepare_invitation('restore@example.com', 'reviewer', 'First Name', '00000000-0000-0000-0000-0000000e1aa1');
insert into auth.users (id, email, raw_user_meta_data) values (
  '00000000-0000-0000-0000-0000000e1ab1', 'restore@example.com',
  jsonb_build_object('invitation_id', (select id::text from public.invitations where email = 'restore@example.com'))
);
update public.invitations set expires_at = now() - interval '1 hour' where email = 'restore@example.com';
create temporary table earlier as select * from public.invitations where email = 'restore@example.com';

-- The administrator re-sends it as an admin invitation, which changes the
-- login's profile, and then the email can't be sent.
select public.prepare_invitation('restore@example.com', 'admin', 'Second Name', '00000000-0000-0000-0000-0000000e1aa1');
select is(
  (select role::text || ' / ' || name from public.profiles where id = '00000000-0000-0000-0000-0000000e1ab1'),
  'admin / Second Name', 'the re-send changed the never-used login''s role and name'
);

select lives_ok(
  $$select public.restore_invitation(e.id, e.role, e.name, e.invited_by, e.expires_at, e.accepted_at, null) from earlier e$$,
  'the server restores the earlier invitation'
);
select is(
  (select i.role::text || ' / ' || i.name from public.invitations i where i.email = 'restore@example.com'),
  'reviewer / First Name', 'the invitation has its earlier role and name'
);
select ok(
  (select i.expires_at = e.expires_at and i.accepted_at is null
   from public.invitations i join earlier e on e.id = i.id),
  'the invitation keeps its earlier expiry, so it stays expired'
);
select is(
  (select role::text || ' / ' || name from public.profiles where id = '00000000-0000-0000-0000-0000000e1ab1'),
  'reviewer / First Name', 'the never-used login gets its earlier role and name back'
);
select is(
  (select role::text from public.profiles where id = '00000000-0000-0000-0000-0000000e1aa1'),
  'admin', 'no other profile changes'
);

-- Nobody else can call it.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e1aa1", "role": "authenticated"}', true);
select throws_ok(
  $$select public.restore_invitation(e.id, 'admin', 'Taken', e.invited_by, now() + interval '1 day', null, null) from earlier e$$,
  '42501', null, 'signed-in users, administrators included, can''t restore invitations'
);
reset role;
set local role anon;
select throws_ok(
  $$select public.restore_invitation('00000000-0000-0000-0000-000000000000', 'admin', 'Taken', null, now(), null, null)$$,
  '42501', null, 'signed-out users can''t restore invitations'
);
reset role;

select * from finish();
rollback;
