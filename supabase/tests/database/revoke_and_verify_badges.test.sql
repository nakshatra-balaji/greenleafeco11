-- Revoking and verifying badges (docs/api.md §5.2 and §6.7; badges plan step
-- 1.3): who can revoke, the reason, revoking twice, what verification shows
-- for valid, expired, and revoked badges and unknown IDs, and that it shows
-- nothing private.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- People: two farms, a reviewer, and an administrator.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000b3fa1', 'rv-farm-a@example.com', '{"name": "Farm A", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000b3fb1', 'rv-farm-b@example.com', '{"name": "Farm B", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000b3e01', 'rv-reviewer@example.com', '{"name": "Rita Reviewer", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000b3ad1', 'rv-admin@example.com', '{"name": "Admin", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-0000000b3e01';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000b3ad1';
insert into public.farms (id, profile_id, farm_name, contact_phone, contact_email, address_street, address_city, address_state, address_zip) values
  ('00000000-0000-0000-0000-00000b3f0a01', '00000000-0000-0000-0000-0000000b3fa1', 'Fern Test Farm',
   '555-0142', 'private@example.com', '12 Hidden Lane', 'Ithaca', 'New York', '14850'),
  ('00000000-0000-0000-0000-00000b3f0b01', '00000000-0000-0000-0000-0000000b3fb1', 'Farm B',
   null, null, null, null, null, null);
-- Only approved farms can have submissions (GLE-155).
update public.farms set approval_status = true
where id in ('00000000-0000-0000-0000-00000b3f0a01', '00000000-0000-0000-0000-00000b3f0b01');

-- A badge type of the test's own with one criterion, now at version 2.
insert into public.badge_types (id, name, icon, position) values
  ('00000000-0000-0000-0000-00000b370001', 'Verify test type', 'water', 9101);
insert into public.criteria (id, name, version, badge_type_id) values
  ('00000000-0000-0000-0000-00000b3c0001', 'Drip irrigation', 2, '00000000-0000-0000-0000-00000b370001');

-- Farm A's approved submission, against version 1, decided yesterday.
insert into public.evidence_submissions (id, farm_id, criteria_id, status, submitted_at, criteria_version) values
  ('00000000-0000-0000-0000-00000b350001', '00000000-0000-0000-0000-00000b3f0a01', '00000000-0000-0000-0000-00000b3c0001',
   'approved', now() - interval '2 days', 1);
insert into public.review_decisions (evidence_submission_id, reviewer_id, decision, reason, submitted_at) values
  ('00000000-0000-0000-0000-00000b350001', '00000000-0000-0000-0000-0000000b3e01', 'approved', 'Private approval notes', now() - interval '1 day');

-- Farm A's badges: one valid, issued yesterday from that submission, and one
-- that expired a year ago. Farm B has a valid one.
insert into public.badges (id, public_id, farm_id, badge_type_id, granted_at, expires_at) values
  ('00000000-0000-0000-0000-00000b3b0001', '00000000-0000-0000-0000-00000b3d0001', '00000000-0000-0000-0000-00000b3f0a01',
   '00000000-0000-0000-0000-00000b370001', now() - interval '1 day', now() + interval '1 year'),
  ('00000000-0000-0000-0000-00000b3b0002', '00000000-0000-0000-0000-00000b3d0002', '00000000-0000-0000-0000-00000b3f0a01',
   '00000000-0000-0000-0000-00000b370001', now() - interval '2 years', now() - interval '1 year'),
  ('00000000-0000-0000-0000-00000b3b0003', '00000000-0000-0000-0000-00000b3d0003', '00000000-0000-0000-0000-00000b3f0b01',
   '00000000-0000-0000-0000-00000b370001', now() - interval '1 day', now() + interval '1 year');
insert into public.badge_submissions (badge_id, evidence_submission_id) values
  ('00000000-0000-0000-0000-00000b3b0001', '00000000-0000-0000-0000-00000b350001');

-- Signed out: anyone verifies a badge by its public ID.
set local role anon;
select is(
  public.get_public_badge('00000000-0000-0000-0000-00000b3d0001') ->> 'status',
  'valid', 'a signed-out user verifies a valid badge'
);
select is(
  public.get_public_badge('00000000-0000-0000-0000-00000b3d0001')
    - 'granted_at' - 'expires_at',
  '{"public_id": "00000000-0000-0000-0000-00000b3d0001", "status": "valid", "badge_type": "Verify test type",
    "revoked_at": null,
    "farm": {"farm_name": "Fern Test Farm", "public_location": {"city": "Ithaca", "state": "New York"}},
    "criteria": [{"name": "Drip irrigation", "version": 1}]}'::jsonb,
  'the result has the badge type, the farm''s name, city, and state, and the criteria at the versions approved, and nothing else'
);
select ok(
  (public.get_public_badge('00000000-0000-0000-0000-00000b3d0001') ->> 'expires_at')::timestamptz = now() + interval '1 year'
  and (public.get_public_badge('00000000-0000-0000-0000-00000b3d0001') ->> 'granted_at')::timestamptz = now() - interval '1 day',
  'the result has the issue and expiry dates'
);
select ok(
  public.get_public_badge('00000000-0000-0000-0000-00000b3d0001')::text
    !~* '(b3b0001|b3f0a01|b3fa1|b350001|b3e01|Hidden Lane|14850|555-0142|private@example|Rita|approval notes)',
  'the result has no internal ID, street address, ZIP, contact detail, reviewer, or approval notes'
);
select is(
  public.get_public_badge('00000000-0000-0000-0000-00000b3d0002') ->> 'status',
  'expired', 'a badge past its expiry date verifies as expired'
);
select is(
  public.get_public_badge('00000000-0000-0000-0000-00000b3d0002') -> 'criteria',
  '[]'::jsonb, 'a badge with no recorded criteria lists none'
);
select is(
  public.get_public_badge('00000000-0000-0000-0000-00000b3d9999'),
  null, 'an unknown ID gives nothing'
);
select is(
  public.get_public_badge('00000000-0000-0000-0000-00000b3b0001'),
  null, 'a badge''s internal ID doesn''t verify'
);
select throws_ok(
  $$select public.revoke_badge('00000000-0000-0000-0000-00000b3b0001', 'Because')$$,
  '42501', null, 'signed-out users can''t revoke badges'
);
reset role;

-- Only administrators revoke.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000b3fa1", "role": "authenticated"}', true);
select throws_ok(
  $$select public.revoke_badge('00000000-0000-0000-0000-00000b3b0003', 'Because')$$,
  '42501', 'Administrator account required', 'a farm can''t revoke badges'
);
select is(
  public.get_public_badge('00000000-0000-0000-0000-00000b3d0003') ->> 'status',
  'valid', 'a signed-in user verifies another farm''s badge'
);
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000b3e01", "role": "authenticated"}', true);
select throws_ok(
  $$select public.revoke_badge('00000000-0000-0000-0000-00000b3b0001', 'Because')$$,
  '42501', 'Administrator account required', 'a reviewer can''t revoke badges'
);

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000b3ad1", "role": "authenticated"}', true);
select throws_ok(
  $$select public.revoke_badge('00000000-0000-0000-0000-00000b3b0001', '   ')$$,
  '22023', 'A reason is required', 'revoking needs a reason'
);
select throws_ok(
  $$select public.revoke_badge('00000000-0000-0000-0000-00000b3b9999', 'Because')$$,
  '42501', 'Badge not found', 'an unknown badge can''t be revoked'
);
select lives_ok(
  $$select public.revoke_badge('00000000-0000-0000-0000-00000b3b0001', '  Evidence was not the farm''s own  ')$$,
  'an administrator revokes a badge'
);
select is(
  (select status::text || ' / ' || (revoked_at = now()) || ' / ' || revoked_reason
   from public.badges where id = '00000000-0000-0000-0000-00000b3b0001'),
  'revoked / true / Evidence was not the farm''s own', 'the badge is revoked now, with the trimmed reason'
);
select throws_ok(
  $$select public.revoke_badge('00000000-0000-0000-0000-00000b3b0001', 'Again')$$,
  '55000', 'This badge is already revoked', 'a badge can''t be revoked twice'
);
select lives_ok(
  $$select public.revoke_badge('00000000-0000-0000-0000-00000b3b0002', 'Issued by mistake')$$,
  'an expired badge can be revoked too'
);
reset role;

-- A revoked badge stays verifiable as revoked, without the reason.
set local role anon;
select is(
  public.get_public_badge('00000000-0000-0000-0000-00000b3d0001') ->> 'status',
  'revoked', 'a revoked badge verifies as revoked'
);
select ok(
  (public.get_public_badge('00000000-0000-0000-0000-00000b3d0001') ->> 'revoked_at')::timestamptz = now(),
  'the result says when it was revoked'
);
select ok(
  public.get_public_badge('00000000-0000-0000-0000-00000b3d0001')::text !~* 'not the farm',
  'the result never has the revocation reason'
);
select is(
  public.get_public_badge('00000000-0000-0000-0000-00000b3d0002') ->> 'status',
  'revoked', 'a revoked badge verifies as revoked even after its expiry date'
);
reset role;

-- After a revocation the farm resubmits: its earlier approval no longer
-- completes the type.
select is(
  public.issue_badge_if_complete('00000000-0000-0000-0000-00000b3f0a01', '00000000-0000-0000-0000-00000b370001'),
  null, 'the approval behind a revoked badge doesn''t earn the type again'
);

-- Deleting a farm deletes its badges, which then verify as not found.
delete from public.farms where id = '00000000-0000-0000-0000-00000b3f0b01';
select is(
  public.get_public_badge('00000000-0000-0000-0000-00000b3d0003'),
  null, 'a deleted farm''s badge gives the same nothing as an unknown ID'
);

select * from finish();
rollback;
