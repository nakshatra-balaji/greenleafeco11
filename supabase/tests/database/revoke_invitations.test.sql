-- Revoking a pending invitation (admin and volunteering plan entry 8.3;
-- decisions 2026-11-17): who can revoke; pending only; the profile goes with
-- the revocation and the login is returned for the Edge Function to delete;
-- repeating it; refusing when the invitee's account has records to keep; a
-- revoked invitation granting nothing; inviting the email again; restoring
-- after a failed re-send; the Users list; and the audit log.
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000202a0001', 'rv-admin@example.com', '{"name": "Rv Admin", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000202a0002', 'rv-member@example.com', '{"name": "Rv Member", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000202a0001';

-- Invitations: two pending with logins, one of whose invitee has started a
-- review; one pending with no login; one expired; one accepted.
insert into public.invitations (id, email, role, name, invited_by, expires_at, accepted_at) values
  ('00000000-0000-0000-0000-0000202b0001', 'rv-pending@example.com', 'reviewer', 'Rv Pending', '00000000-0000-0000-0000-0000202a0001', now() + interval '20 hours', null),
  ('00000000-0000-0000-0000-0000202b0002', 'rv-busy@example.com', 'reviewer', 'Rv Busy', '00000000-0000-0000-0000-0000202a0001', now() + interval '20 hours', null),
  ('00000000-0000-0000-0000-0000202b0003', 'rv-nologin@example.com', 'admin', 'Rv Nologin', '00000000-0000-0000-0000-0000202a0001', now() + interval '20 hours', null),
  ('00000000-0000-0000-0000-0000202b0004', 'rv-expired@example.com', 'reviewer', 'Rv Expired', '00000000-0000-0000-0000-0000202a0001', now() - interval '1 hour', null),
  ('00000000-0000-0000-0000-0000202b0005', 'rv-accepted@example.com', 'reviewer', 'Rv Accepted', '00000000-0000-0000-0000-0000202a0001', now() - interval '2 days', now() - interval '3 days');
-- Their logins, made as the Edge Function makes them: the sign-up trigger
-- creates each profile from its invitation.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000202c0001', 'rv-pending@example.com', '{"invitation_id": "00000000-0000-0000-0000-0000202b0001"}'),
  ('00000000-0000-0000-0000-0000202c0002', 'rv-busy@example.com', '{"invitation_id": "00000000-0000-0000-0000-0000202b0002"}');
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000202c0005', 'rv-accepted@example.com', '{"name": "Rv Accepted", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-0000202c0005';

-- The busy invitee has a review in progress, which has to be kept.
insert into public.farms (id, profile_id, farm_name, approval_status) values
  ('00000000-0000-0000-0000-0000202f0001', '00000000-0000-0000-0000-0000202a0002', 'Rv Farm', true);
insert into public.criteria (id, name, badge_type_id) values
  ('00000000-0000-0000-0000-0000202e0001', 'Rv Criterion', 'b4d9e000-0000-0000-0000-000000000001');
insert into public.evidence_submissions (id, farm_id, criteria_id, status, submitted_at, criteria_version) values
  ('00000000-0000-0000-0000-0000202d0001', '00000000-0000-0000-0000-0000202f0001', '00000000-0000-0000-0000-0000202e0001', 'submitted', now(), 1);
insert into public.review_decisions (evidence_submission_id, reviewer_id) values
  ('00000000-0000-0000-0000-0000202d0001', '00000000-0000-0000-0000-0000202c0002');

-- Who can revoke: only the Edge Function, for an administrator.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000202a0001"}', true);
select throws_ok($$select public.revoke_invitation('00000000-0000-0000-0000-0000202b0001', '00000000-0000-0000-0000-0000202a0001')$$,
  '42501', null, 'not even an administrator calls it from the app');
reset role;
set local role anon;
select throws_ok($$select public.revoke_invitation('00000000-0000-0000-0000-0000202b0001', '00000000-0000-0000-0000-0000202a0001')$$,
  '42501', null, 'nor anyone signed out');
reset role;
select throws_ok($$select public.revoke_invitation('00000000-0000-0000-0000-0000202b0001', '00000000-0000-0000-0000-0000202a0002')$$,
  '42501', null, 'it refuses to act for anyone but an administrator');
select throws_ok($$select public.revoke_invitation('00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-0000202a0001')$$,
  'P0002', null, 'an unknown invitation is refused');

-- Pending only.
select throws_ok($$select public.revoke_invitation('00000000-0000-0000-0000-0000202b0005', '00000000-0000-0000-0000-0000202a0001')$$,
  '55000', 'This invitation has been accepted, so it can''t be revoked', 'an accepted invitation can''t be revoked');
select throws_ok($$select public.revoke_invitation('00000000-0000-0000-0000-0000202b0004', '00000000-0000-0000-0000-0000202a0001')$$,
  '55000', 'This invitation has expired, so it already grants nothing', 'nor an expired one');
select throws_ok($$select public.revoke_invitation('00000000-0000-0000-0000-0000202b0002', '00000000-0000-0000-0000-0000202a0001')$$,
  '55000', 'The invitee has already used their account, so the invitation can''t be revoked',
  'nor one whose invitee has records to keep, such as a review');
select ok((select revoked_at is null from public.invitations where id = '00000000-0000-0000-0000-0000202b0002')
  and exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-0000202c0002'),
  'which changes nothing');

-- Revoking: the profile goes at once, and the login is returned.
select is(public.revoke_invitation('00000000-0000-0000-0000-0000202b0001', '00000000-0000-0000-0000-0000202a0001'),
  '00000000-0000-0000-0000-0000202c0001'::uuid, 'revoking returns the invitee''s login for deletion');
select ok((select revoked_at is not null and accepted_at is null from public.invitations where id = '00000000-0000-0000-0000-0000202b0001'),
  'the invitation is kept, revoked');
select ok(not exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-0000202c0001'),
  'and the invitee''s profile, with its role, is gone at once');
select is(public.revoke_invitation('00000000-0000-0000-0000-0000202b0001', '00000000-0000-0000-0000-0000202a0001'),
  '00000000-0000-0000-0000-0000202c0001'::uuid, 'revoking again returns the login while it''s still there, to finish deleting it');
select is(public.revoke_invitation('00000000-0000-0000-0000-0000202b0003', '00000000-0000-0000-0000-0000202a0001'),
  null::uuid, 'an invitation with no login is revoked, with nothing to delete');

-- A revoked invitation grants nothing.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000202c0001"}', true);
select is(public.invitation_pending(), false, 'its login has no invitation left to accept');
select public.complete_invitation();
reset role;
select is((select accepted_at from public.invitations where id = '00000000-0000-0000-0000-0000202b0001'), null::timestamptz,
  'and accepting it changes nothing');
select throws_ok($$insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000202c0003', 'rv-nologin@example.com', '{"invitation_id": "00000000-0000-0000-0000-0000202b0003"}')$$,
  null, 'No pending invitation for this email', 'its link makes no account');
select throws_ok($$update public.invitations set accepted_at = now() where id = '00000000-0000-0000-0000-0000202b0003'$$,
  '23514', null, 'and an invitation can''t be both revoked and accepted');

-- Listed as revoked, with or without its login.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000202a0001"}', true);
select is(
  (select string_agg(name || ':' || status, ', ' order by name) from public.admin_users(p_search => 'rv-', p_limit => 101) where status <> 'active'),
  'Rv Busy:invited, Rv Expired:invitation_expired, Rv Nologin:revoked, Rv Pending:revoked',
  'the Users list shows both revoked invitations as revoked, and the refused one still invited'
);
select is((select count(*)::integer from public.admin_users(p_search => 'rv-', p_status => 'revoked')), 2, 'and filters by it');
select ok((select profile_id is null and invitation_id = '00000000-0000-0000-0000-0000202b0001'
  from public.admin_users(p_search => 'rv-pending')), 'a revoked invitation is listed by its invitation, with no profile');
reset role;

-- Who revoked it, in the audit log.
select ok(exists (select 1 from audit.audit_log
  where table_name = 'invitations' and record_id = '00000000-0000-0000-0000-0000202b0001' and action = 'update'
    and old_data ->> 'revoked_at' is null and new_data ->> 'revoked_at' is not null
    and profile_id = '00000000-0000-0000-0000-0000202a0001'), 'the audit log records the revocation against the administrator');
select ok(exists (select 1 from audit.audit_log
  where table_name = 'profiles' and record_id = '00000000-0000-0000-0000-0000202c0001' and action = 'delete'
    and profile_id = '00000000-0000-0000-0000-0000202a0001'), 'and the profile it removed');

-- Inviting the email again re-sends it. The login is still there (its
-- deletion didn't finish), so it gets a profile again.
select ok((select revoked_at is null and accepted_at is null and expires_at > now() and name = 'Rv Pending Again'
  from public.prepare_invitation('rv-pending@example.com', 'reviewer', 'Rv Pending Again', '00000000-0000-0000-0000-0000202a0001')),
  'inviting the email again starts it over and clears the revocation');
select is((select role::text || ':' || name from public.profiles where id = '00000000-0000-0000-0000-0000202c0001'), 'reviewer:Rv Pending Again',
  'and the login it reuses has its profile again');

-- Revoked again, and this time the Edge Function deletes the login.
select is(public.revoke_invitation('00000000-0000-0000-0000-0000202b0001', '00000000-0000-0000-0000-0000202a0001'),
  '00000000-0000-0000-0000-0000202c0001'::uuid, 'it can be revoked again');
delete from auth.users where id = '00000000-0000-0000-0000-0000202c0001';
select is(public.revoke_invitation('00000000-0000-0000-0000-0000202b0001', '00000000-0000-0000-0000-0000202a0001'),
  null::uuid, 'once the login is gone, revoking again has nothing left to do');
select ok((select revoked_at is null from public.prepare_invitation('rv-pending@example.com', 'admin', 'Rv Pending', '00000000-0000-0000-0000-0000202a0001')),
  'and the email can be invited again, even for another role');

-- A failed re-send of a revoked invitation puts the revocation back.
select public.revoke_invitation('00000000-0000-0000-0000-0000202b0001', '00000000-0000-0000-0000-0000202a0001');
select public.prepare_invitation('rv-pending@example.com', 'reviewer', 'Rv Retry', '00000000-0000-0000-0000-0000202a0001');
-- The send made a login, then failed.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000202c0006', 'rv-pending@example.com', '{"invitation_id": "00000000-0000-0000-0000-0000202b0001"}');
select ok(exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-0000202c0006'), 'the send''s login got a profile');
select lives_ok($$select public.restore_invitation('00000000-0000-0000-0000-0000202b0001', 'admin', 'Rv Pending',
  '00000000-0000-0000-0000-0000202a0001', now() + interval '1 hour', null, now() - interval '1 minute')$$,
  'the Edge Function restores the revoked invitation');
select ok((select revoked_at is not null from public.invitations where id = '00000000-0000-0000-0000-0000202b0001'),
  'which is revoked again');
select ok(not exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-0000202c0006'),
  'and the failed send''s login keeps no profile');
set local role authenticated;
select throws_ok($$select public.restore_invitation('00000000-0000-0000-0000-0000202b0001', 'admin', 'X', null, now(), null, null)$$,
  '42501', null, 'signed-in users can''t restore invitations');
reset role;

select * from finish();
rollback;
