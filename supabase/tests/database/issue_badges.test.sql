-- Issuing badges on approval (docs/api.md §6.3, docs/data-model.md badges;
-- badges plan step 1.2): the approval that completes a badge type issues the
-- badge; renewing before and after expiry; approvals that are too old or
-- from before a revocation; retries; and inactive types. Two approvals at
-- the same moment can't be tested here, since pgTAP runs in a single
-- session; that's checked separately with two sessions.
-- now() is fixed for the whole test, so earlier approvals and badges are
-- moved into the past by hand where time has to pass.
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

-- People: two farms and a reviewer.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000b1fa1', 'ib-farm-a@example.com', '{"name": "Farm A", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000b1fb1', 'ib-farm-b@example.com', '{"name": "Farm B", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000b1e01', 'ib-reviewer@example.com', '{"name": "Reviewer", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-0000000b1e01';
insert into public.farms (id, profile_id, farm_name) values
  ('00000000-0000-0000-0000-00000b1f0a01', '00000000-0000-0000-0000-0000000b1fa1', 'Farm A'),
  ('00000000-0000-0000-0000-00000b1f0b01', '00000000-0000-0000-0000-0000000b1fb1', 'Farm B');
update public.farms set approval_status = true;


-- Badge types of the test's own, so other criteria in the database don't
-- matter: T has active criteria C1 (now at version 2) and C2 and a retired
-- C3; T-off is inactive, with one criterion, C5.
insert into public.badge_types (id, name, icon, position) values
  ('00000000-0000-0000-0000-00000b170001', 'Test type', 'soil', 9001);
insert into public.badge_types (id, name, icon, position, active) values
  ('00000000-0000-0000-0000-00000b170002', 'Test type, inactive', 'soil', 9002, false);
insert into public.criteria (id, name, active, version, badge_type_id) values
  ('00000000-0000-0000-0000-00000b1c0001', 'C1', true, 2, '00000000-0000-0000-0000-00000b170001'),
  ('00000000-0000-0000-0000-00000b1c0002', 'C2', true, 1, '00000000-0000-0000-0000-00000b170001'),
  ('00000000-0000-0000-0000-00000b1c0003', 'C3', false, 1, '00000000-0000-0000-0000-00000b170001'),
  ('00000000-0000-0000-0000-00000b1c0005', 'C5', true, 1, '00000000-0000-0000-0000-00000b170002');

-- Submitted and waiting for review: A1 (C1, submitted against version 1) and
-- A2 (C2) are Farm A's; B1 (C1) and B5 (C5) are Farm B's.
insert into public.evidence_submissions (id, farm_id, criteria_id, status, submitted_at, criteria_version) values
  ('00000000-0000-0000-0000-00000b15a001', '00000000-0000-0000-0000-00000b1f0a01', '00000000-0000-0000-0000-00000b1c0001', 'submitted', now(), 1),
  ('00000000-0000-0000-0000-00000b15a002', '00000000-0000-0000-0000-00000b1f0a01', '00000000-0000-0000-0000-00000b1c0002', 'submitted', now(), 1),
  ('00000000-0000-0000-0000-00000b15b001', '00000000-0000-0000-0000-00000b1f0b01', '00000000-0000-0000-0000-00000b1c0001', 'submitted', now(), 2),
  ('00000000-0000-0000-0000-00000b15b005', '00000000-0000-0000-0000-00000b1f0b01', '00000000-0000-0000-0000-00000b1c0005', 'submitted', now(), 1);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000b1e01", "role": "authenticated"}', true);

-- Nobody calls the issuing function directly.
select throws_ok(
  $$select public.issue_badge_if_complete('00000000-0000-0000-0000-00000b1f0a01', '00000000-0000-0000-0000-00000b170001')$$,
  '42501', null, 'signed-in users can''t issue badges directly'
);

-- An approval that doesn't complete the type issues nothing; neither does a
-- rejection or a clarification request.
select public.start_review('00000000-0000-0000-0000-00000b15a001');
select public.record_review_decision('00000000-0000-0000-0000-00000b15a001', 'approved', 'Meets the rubric.');
select public.start_review('00000000-0000-0000-0000-00000b15b001');
select public.record_review_decision('00000000-0000-0000-0000-00000b15b001', 'rejected', 'Not enough');
select public.start_review('00000000-0000-0000-0000-00000b15a002');
select public.record_review_decision('00000000-0000-0000-0000-00000b15a002', 'requires_clarification', 'Which field?');
reset role;
select is(
  (select count(*)::int from public.badges
   where farm_id in ('00000000-0000-0000-0000-00000b1f0a01', '00000000-0000-0000-0000-00000b1f0b01')),
  0, 'an approval that leaves a criterion unapproved, a rejection, and a clarification request issue no badge'
);

-- The approval that completes the type issues the badge. The farm resubmits
-- A2 first; its clarification request is moved an hour back so the two
-- decisions on A2 don't share a time.
set local session_replication_role = replica;
update public.review_decisions set submitted_at = now() - interval '1 hour'
where evidence_submission_id = '00000000-0000-0000-0000-00000b15a002';
set local session_replication_role = origin;
update public.evidence_submissions set status = 'submitted' where id = '00000000-0000-0000-0000-00000b15a002';
set local role authenticated;
select public.start_review('00000000-0000-0000-0000-00000b15a002');
select public.record_review_decision('00000000-0000-0000-0000-00000b15a002', 'approved', 'Clear now');
reset role;
select is(
  (select count(*)::int from public.badges
   where farm_id = '00000000-0000-0000-0000-00000b1f0a01'
     and badge_type_id = '00000000-0000-0000-0000-00000b170001' and status = 'valid'),
  1, 'the approval that completes the type issues the badge, without the retired criterion'
);
select ok(
  (select granted_at = now() and expires_at = now() + interval '12 months' from public.badges
   where farm_id = '00000000-0000-0000-0000-00000b1f0a01'),
  'the badge lasts the type''s 12 months from when it''s issued'
);
select set_eq(
  $$select bs.evidence_submission_id from public.badge_submissions bs
    join public.badges b on b.id = bs.badge_id where b.farm_id = '00000000-0000-0000-0000-00000b1f0a01'$$,
  array['00000000-0000-0000-0000-00000b15a001', '00000000-0000-0000-0000-00000b15a002']::uuid[],
  'the badge records the approvals it was issued from, including one against an earlier criterion version'
);
select is(
  (select count(*)::int from public.badges where farm_id = '00000000-0000-0000-0000-00000b1f0b01'),
  0, 'another farm gets nothing'
);
create temporary table first_badge as
  select * from public.badges where farm_id = '00000000-0000-0000-0000-00000b1f0a01';
grant select on first_badge to authenticated;

-- A retried decision issues nothing more.
set local role authenticated;
select lives_ok(
  $$select public.record_review_decision('00000000-0000-0000-0000-00000b15a002', 'approved', 'Clear now')$$,
  'repeating the approval returns it'
);
reset role;
select is(
  (select count(*)::int from public.badges where farm_id = '00000000-0000-0000-0000-00000b1f0a01'),
  1, 'a retried approval issues no second badge'
);

-- A criterion added to the type later doesn't affect the badge.
insert into public.criteria (id, name, badge_type_id) values
  ('00000000-0000-0000-0000-00000b1c0004', 'C4', '00000000-0000-0000-0000-00000b170001');
select ok(
  (select b.status = 'valid' and b.expires_at = f.expires_at
   from public.badges b join first_badge f on f.id = b.id),
  'adding a criterion to the type leaves an issued badge valid'
);
update public.criteria set active = false where id = '00000000-0000-0000-0000-00000b1c0004';

-- An inactive type can't be earned.
set local role authenticated;
select public.start_review('00000000-0000-0000-0000-00000b15b005');
select public.record_review_decision('00000000-0000-0000-0000-00000b15b005', 'approved', 'Meets the rubric.');
reset role;
select is(
  (select count(*)::int from public.badges where farm_id = '00000000-0000-0000-0000-00000b1f0b01'),
  0, 'an inactive badge type can''t be earned'
);

-- Six months later: the farm gets both criteria approved again while the
-- badge is still valid.
set local session_replication_role = replica;
update public.review_decisions set submitted_at = now() - interval '6 months'
where evidence_submission_id in ('00000000-0000-0000-0000-00000b15a001', '00000000-0000-0000-0000-00000b15a002');
update public.badges set granted_at = now() - interval '6 months', expires_at = now() + interval '6 months'
where farm_id = '00000000-0000-0000-0000-00000b1f0a01';
set local session_replication_role = origin;
insert into public.evidence_submissions (id, farm_id, criteria_id, status, submitted_at, criteria_version) values
  ('00000000-0000-0000-0000-00000b15a011', '00000000-0000-0000-0000-00000b1f0a01', '00000000-0000-0000-0000-00000b1c0001', 'submitted', now(), 2),
  ('00000000-0000-0000-0000-00000b15a012', '00000000-0000-0000-0000-00000b1f0a01', '00000000-0000-0000-0000-00000b1c0002', 'submitted', now(), 1);
set local role authenticated;
select public.start_review('00000000-0000-0000-0000-00000b15a011');
select public.record_review_decision('00000000-0000-0000-0000-00000b15a011', 'approved', 'Meets the rubric.');
reset role;
select ok(
  (select expires_at = now() + interval '6 months' from public.badges where farm_id = '00000000-0000-0000-0000-00000b1f0a01'),
  'one criterion approved again doesn''t renew the badge'
);
set local role authenticated;
select public.start_review('00000000-0000-0000-0000-00000b15a012');
select public.record_review_decision('00000000-0000-0000-0000-00000b15a012', 'approved', 'Meets the rubric.');
reset role;
select is(
  (select count(*)::int from public.badges where farm_id = '00000000-0000-0000-0000-00000b1f0a01'),
  1, 'renewing before expiry issues no second badge'
);
select ok(
  (select b.public_id = f.public_id and b.granted_at = now() - interval '6 months'
   from public.badges b join first_badge f on f.id = b.id),
  'the renewed badge keeps its public ID and issue date'
);
select ok(
  (select expires_at = now() + interval '12 months' from public.badges where farm_id = '00000000-0000-0000-0000-00000b1f0a01'),
  'renewing moves the expiry to 12 months from the approval that completed it'
);
select set_eq(
  $$select bs.evidence_submission_id from public.badge_submissions bs
    join public.badges b on b.id = bs.badge_id where b.farm_id = '00000000-0000-0000-0000-00000b1f0a01'$$,
  array['00000000-0000-0000-0000-00000b15a011', '00000000-0000-0000-0000-00000b15a012']::uuid[],
  'the renewed badge''s links switch to the approvals that renewed it'
);

-- Thirteen months later the badge has expired, and its approvals are too old.
set local session_replication_role = replica;
update public.review_decisions set submitted_at = now() - interval '13 months'
where evidence_submission_id in ('00000000-0000-0000-0000-00000b15a011', '00000000-0000-0000-0000-00000b15a012');
update public.review_decisions set submitted_at = now() - interval '19 months'
where evidence_submission_id in ('00000000-0000-0000-0000-00000b15a001', '00000000-0000-0000-0000-00000b15a002');
update public.badges set granted_at = now() - interval '19 months', expires_at = now() - interval '1 month'
where farm_id = '00000000-0000-0000-0000-00000b1f0a01';
set local session_replication_role = origin;
insert into public.evidence_submissions (id, farm_id, criteria_id, status, submitted_at, criteria_version) values
  ('00000000-0000-0000-0000-00000b15a021', '00000000-0000-0000-0000-00000b1f0a01', '00000000-0000-0000-0000-00000b1c0001', 'submitted', now(), 2),
  ('00000000-0000-0000-0000-00000b15a022', '00000000-0000-0000-0000-00000b1f0a01', '00000000-0000-0000-0000-00000b1c0002', 'submitted', now(), 1);
set local role authenticated;
select public.start_review('00000000-0000-0000-0000-00000b15a021');
select public.record_review_decision('00000000-0000-0000-0000-00000b15a021', 'approved', 'Meets the rubric.');
reset role;
select is(
  (select count(*)::int from public.badges where farm_id = '00000000-0000-0000-0000-00000b1f0a01'),
  1, 'an approval more than 12 months old doesn''t count toward a new badge'
);
set local role authenticated;
select public.start_review('00000000-0000-0000-0000-00000b15a022');
select public.record_review_decision('00000000-0000-0000-0000-00000b15a022', 'approved', 'Meets the rubric.');
reset role;
select is(
  (select count(*)::int from public.badges where farm_id = '00000000-0000-0000-0000-00000b1f0a01'),
  2, 'completing the type after the badge expired issues a new badge'
);
select ok(
  (select b.public_id <> f.public_id and b.granted_at = now() and b.expires_at = now() + interval '12 months'
   from public.badges b, first_badge f
   where b.farm_id = '00000000-0000-0000-0000-00000b1f0a01' and b.id <> f.id),
  'the new badge has its own public ID and its own 12 months'
);
select ok(
  (select b.status = 'valid' and b.expires_at = now() - interval '1 month'
   from public.badges b join first_badge f on f.id = b.id),
  'the expired badge is left as it was'
);
select set_eq(
  $$select bs.evidence_submission_id from public.badge_submissions bs
    join public.badges b on b.id = bs.badge_id
    where b.farm_id = '00000000-0000-0000-0000-00000b1f0a01' and b.expires_at > now()$$,
  array['00000000-0000-0000-0000-00000b15a021', '00000000-0000-0000-0000-00000b15a022']::uuid[],
  'the new badge records the approvals it was issued from'
);

-- Twenty days later an administrator revokes the new badge (the function
-- comes in step 1.3). The approvals from before the revocation no longer
-- count, so the farm resubmits every criterion.
set local session_replication_role = replica;
update public.review_decisions set submitted_at = now() - interval '20 days'
where evidence_submission_id in ('00000000-0000-0000-0000-00000b15a021', '00000000-0000-0000-0000-00000b15a022');
set local session_replication_role = origin;
update public.badges
set granted_at = now() - interval '20 days', expires_at = now() - interval '20 days' + interval '12 months',
    status = 'revoked', revoked_at = now() - interval '10 days', revoked_reason = 'Evidence was not the farm''s own'
where farm_id = '00000000-0000-0000-0000-00000b1f0a01' and expires_at > now();
insert into public.evidence_submissions (id, farm_id, criteria_id, status, submitted_at, criteria_version) values
  ('00000000-0000-0000-0000-00000b15a031', '00000000-0000-0000-0000-00000b1f0a01', '00000000-0000-0000-0000-00000b1c0001', 'submitted', now(), 2),
  ('00000000-0000-0000-0000-00000b15a032', '00000000-0000-0000-0000-00000b1f0a01', '00000000-0000-0000-0000-00000b1c0002', 'submitted', now(), 1);
set local role authenticated;
select public.start_review('00000000-0000-0000-0000-00000b15a031');
select public.record_review_decision('00000000-0000-0000-0000-00000b15a031', 'approved', 'Meets the rubric.');
reset role;
select is(
  (select count(*)::int from public.badges
   where farm_id = '00000000-0000-0000-0000-00000b1f0a01' and status = 'valid' and expires_at > now()),
  0, 'approvals from before a revocation don''t count toward a new badge'
);
set local role authenticated;
select public.start_review('00000000-0000-0000-0000-00000b15a032');
select public.record_review_decision('00000000-0000-0000-0000-00000b15a032', 'approved', 'Meets the rubric.');
reset role;
select is(
  (select count(*)::int from public.badges
   where farm_id = '00000000-0000-0000-0000-00000b1f0a01' and status = 'valid' and expires_at > now()),
  1, 'a revoked badge type can be earned again by resubmitting every criterion'
);
select is(
  (select count(*)::int from public.badges where farm_id = '00000000-0000-0000-0000-00000b1f0a01'),
  3, 'the expired and revoked badges are kept'
);
select set_eq(
  $$select bs.evidence_submission_id from public.badge_submissions bs
    join public.badges b on b.id = bs.badge_id
    where b.farm_id = '00000000-0000-0000-0000-00000b1f0a01' and b.status = 'valid' and b.expires_at > now()$$,
  array['00000000-0000-0000-0000-00000b15a031', '00000000-0000-0000-0000-00000b15a032']::uuid[],
  'the re-earned badge records only approvals from after the revocation'
);

-- A type with no active criteria can't be earned, and the decision itself
-- is unchanged by badge issuing.
update public.criteria set active = false
where badge_type_id = '00000000-0000-0000-0000-00000b170001';
select is(
  public.issue_badge_if_complete('00000000-0000-0000-0000-00000b1f0b01', '00000000-0000-0000-0000-00000b170001'),
  null, 'a badge type with no active criteria can''t be earned'
);
select is(
  (select status::text from public.evidence_submissions where id = '00000000-0000-0000-0000-00000b15a032'),
  'approved', 'the approval still sets the submission''s status'
);
select is(
  (select decision::text || ' / ' || (submitted_at = now())
   from public.review_decisions where evidence_submission_id = '00000000-0000-0000-0000-00000b15a032'),
  'approved / true', 'the approval is still recorded as before'
);

select * from finish();
rollback;
