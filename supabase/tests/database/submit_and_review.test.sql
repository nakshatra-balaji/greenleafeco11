-- Submitting evidence and reviewing it (docs/api.md §6.2 and §6.3): who can
-- call each function, the required-answer and state checks, the review lock,
-- retries, and the submission's status after each decision. Two requests at
-- the same moment can't be tested here, since pgTAP runs in a single session;
-- these tests cover one request after another, and simultaneous requests are
-- checked separately with two sessions.
begin;
create extension if not exists pgtap with schema extensions;
select plan(52);

-- Runs a statement and returns its error's detail, or null if it succeeds.
create function pg_temp.error_detail(statement text) returns text
language plpgsql as $$
declare detail text;
begin
  execute statement;
  return null;
exception when others then
  get stacked diagnostics detail = pg_exception_detail;
  return detail;
end;
$$;

-- People: two farms, two reviewers, an administrator, and a community member.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000e8fa1', 'sr-farm-a@example.com', '{"name": "Farm A", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000e8fb1', 'sr-farm-b@example.com', '{"name": "Farm B", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000e8e01', 'sr-reviewer-1@example.com', '{"name": "Reviewer 1", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000e8e02', 'sr-reviewer-2@example.com', '{"name": "Reviewer 2", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000e8ad1', 'sr-admin@example.com', '{"name": "Admin", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000e8c01', 'sr-member@example.com', '{"name": "Member", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'reviewer'
where id in ('00000000-0000-0000-0000-0000000e8e01', '00000000-0000-0000-0000-0000000e8e02');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000e8ad1';
insert into public.farms (id, profile_id, farm_name) values
  ('00000000-0000-0000-0000-00000e8f0a01', '00000000-0000-0000-0000-0000000e8fa1', 'Farm A'),
  ('00000000-0000-0000-0000-00000e8f0b01', '00000000-0000-0000-0000-0000000e8fb1', 'Farm B');
update public.farms set approval_status = true;


-- Criteria: C1 (at version 3) has a required photo, date, and text field and
-- an optional PDF field; C2 has one required text field; C3 is retired.
insert into public.criteria (id, name, active, version, badge_type_id) values
  ('00000000-0000-0000-0000-00000e8c0001', 'C1', true, 3, 'b4d9e000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-00000e8c0002', 'C2', true, 1, 'b4d9e000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-00000e8c0003', 'C3', false, 1, 'b4d9e000-0000-0000-0000-000000000001');
insert into public.evidence_fields (id, criteria_id, label, field_type, required, position) values
  ('00000000-0000-0000-0000-00000e8d0011', '00000000-0000-0000-0000-00000e8c0001', 'Photo', 'image', true, 0),
  ('00000000-0000-0000-0000-00000e8d0012', '00000000-0000-0000-0000-00000e8c0001', 'Planted on', 'date', true, 1),
  ('00000000-0000-0000-0000-00000e8d0013', '00000000-0000-0000-0000-00000e8c0001', 'Notes', 'text', true, 2),
  ('00000000-0000-0000-0000-00000e8d0014', '00000000-0000-0000-0000-00000e8c0001', 'Soil report', 'file', false, 3),
  ('00000000-0000-0000-0000-00000e8d0021', '00000000-0000-0000-0000-00000e8c0002', 'Statement', 'text', true, 0),
  ('00000000-0000-0000-0000-00000e8d0031', '00000000-0000-0000-0000-00000e8c0003', 'Old field', 'text', true, 0);

-- Drafts: S1 is Farm A's for C1, with only a caption so far; S2 is Farm A's
-- for C3, answered before C3 was retired; S3 is Farm B's for C2, answered.
insert into public.evidence_submissions (id, farm_id, criteria_id) values
  ('00000000-0000-0000-0000-00000e850001', '00000000-0000-0000-0000-00000e8f0a01', '00000000-0000-0000-0000-00000e8c0001'),
  ('00000000-0000-0000-0000-00000e850002', '00000000-0000-0000-0000-00000e8f0a01', '00000000-0000-0000-0000-00000e8c0003'),
  ('00000000-0000-0000-0000-00000e850003', '00000000-0000-0000-0000-00000e8f0b01', '00000000-0000-0000-0000-00000e8c0002');
insert into public.evidence_submission_fields (evidence_submission_id, evidence_field_id, text_value, description) values
  ('00000000-0000-0000-0000-00000e850001', '00000000-0000-0000-0000-00000e8d0011', null, 'North field'),
  ('00000000-0000-0000-0000-00000e850002', '00000000-0000-0000-0000-00000e8d0031', 'An answer', null),
  ('00000000-0000-0000-0000-00000e850003', '00000000-0000-0000-0000-00000e8d0021', 'We rotate crops', null);

-- The evidence bucket, which step 2.1 creates for real.
insert into storage.buckets (id, name) values ('evidence', 'evidence') on conflict (id) do nothing;

set local role authenticated;

-- Only the owning farm submits.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8fb1", "role": "authenticated"}', true);
select throws_ok(
  $$select public.submit_evidence('00000000-0000-0000-0000-00000e850001')$$,
  '42501', null, 'a farm cannot submit another farm''s submission');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8e01", "role": "authenticated"}', true);
select throws_ok(
  $$select public.submit_evidence('00000000-0000-0000-0000-00000e850001')$$,
  '42501', null, 'a reviewer cannot submit evidence');

-- Every required field must be answered.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8fa1", "role": "authenticated"}', true);
select throws_ok(
  $$select public.submit_evidence('00000000-0000-0000-0000-00000e850001')$$,
  '23514', null, 'a submission with unanswered required fields cannot be submitted');
reset role;
select is(
  pg_temp.error_detail($$select public.submit_evidence('00000000-0000-0000-0000-00000e850001')$$),
  '00000000-0000-0000-0000-00000e8d0011,00000000-0000-0000-0000-00000e8d0012,00000000-0000-0000-0000-00000e8d0013',
  'the error lists the missing required fields in form order, leaving out optional ones');
insert into public.evidence_submission_fields (evidence_submission_id, evidence_field_id, date_value, text_value) values
  ('00000000-0000-0000-0000-00000e850001', '00000000-0000-0000-0000-00000e8d0012', '2026-03-01', null),
  ('00000000-0000-0000-0000-00000e850001', '00000000-0000-0000-0000-00000e8d0013', null, '   ');
select is(
  pg_temp.error_detail($$select public.submit_evidence('00000000-0000-0000-0000-00000e850001')$$),
  '00000000-0000-0000-0000-00000e8d0011,00000000-0000-0000-0000-00000e8d0013',
  'blank text does not count as an answer');
update public.evidence_submission_fields set text_value = 'Rye and vetch'
where evidence_field_id = '00000000-0000-0000-0000-00000e8d0013';

-- A photo field needs a file in its folder, not just a folder. Storing a
-- file sets the path too (evidence_upload); here the path comes first.
update public.evidence_submission_fields
set path = '00000000-0000-0000-0000-00000e8f0a01/00000000-0000-0000-0000-00000e850001/00000000-0000-0000-0000-00000e8d0011/'
where evidence_field_id = '00000000-0000-0000-0000-00000e8d0011';
select is(
  pg_temp.error_detail($$select public.submit_evidence('00000000-0000-0000-0000-00000e850001')$$),
  '00000000-0000-0000-0000-00000e8d0011',
  'a photo field with no files in its folder is not answered');
insert into storage.objects (bucket_id, name) values
  ('evidence', '00000000-0000-0000-0000-00000e8f0a01/00000000-0000-0000-0000-00000e850001/00000000-0000-0000-0000-00000e8d0014/00000000-0000-0000-0000-0000000e8a01.pdf');
select is(
  pg_temp.error_detail($$select public.submit_evidence('00000000-0000-0000-0000-00000e850001')$$),
  '00000000-0000-0000-0000-00000e8d0011',
  'a file in another field''s folder does not count');
insert into storage.objects (bucket_id, name) values
  ('evidence', '00000000-0000-0000-0000-00000e8f0a01/00000000-0000-0000-0000-00000e850001/00000000-0000-0000-0000-00000e8d0011/00000000-0000-0000-0000-0000000e8a02.jpg');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8fa1", "role": "authenticated"}', true);
select results_eq(
  $$select status::text, criteria_version from public.submit_evidence('00000000-0000-0000-0000-00000e850001')$$,
  $$values ('submitted', 3)$$,
  'a farm submits once every required field is answered, recording the criterion''s version');
select ok(
  (select submitted_at = now() from public.evidence_submissions where id = '00000000-0000-0000-0000-00000e850001'),
  'submitting records when it was submitted');

-- A retry returns the submission unchanged.
reset role;
update public.evidence_submissions set submitted_at = '2026-11-01 12:00+00'
where id = '00000000-0000-0000-0000-00000e850001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8fa1", "role": "authenticated"}', true);
select is(
  (select submitted_at from public.submit_evidence('00000000-0000-0000-0000-00000e850001')),
  '2026-11-01 12:00+00'::timestamptz,
  'submitting again returns the submission unchanged');
select throws_ok(
  $$select public.submit_evidence('00000000-0000-0000-0000-00000e850002')$$,
  '55000', null, 'a submission for a retired criterion cannot be submitted');

-- Who can start a review.
select throws_ok(
  $$select public.start_review('00000000-0000-0000-0000-00000e850001')$$,
  '42501', null, 'a farm cannot start a review');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8ad1", "role": "authenticated"}', true);
select throws_ok(
  $$select public.start_review('00000000-0000-0000-0000-00000e850001')$$,
  '42501', null, 'an administrator cannot start a review');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8c01", "role": "authenticated"}', true);
select throws_ok(
  $$select public.start_review('00000000-0000-0000-0000-00000e850001')$$,
  '42501', null, 'a community member cannot start a review');
select throws_ok(
  $$select public.release_review('00000000-0000-0000-0000-00000e850001')$$,
  '42501', null, 'a community member cannot release a review');

-- The lock.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8e01", "role": "authenticated"}', true);
select throws_ok(
  $$select public.start_review('00000000-0000-0000-0000-00000e850002')$$,
  '42501', null, 'a reviewer cannot start a review of a draft');
select ok(
  (select decision = 'in_progress' and reviewer_id = '00000000-0000-0000-0000-0000000e8e01'
   from public.start_review('00000000-0000-0000-0000-00000e850001')),
  'a reviewer starts a review of a submitted submission');
select is(
  (select id from public.start_review('00000000-0000-0000-0000-00000e850001')),
  (select id from public.review_decisions
   where evidence_submission_id = '00000000-0000-0000-0000-00000e850001' and decision = 'in_progress'),
  'starting the same review again returns it');
select is(
  (select count(*)::int from public.review_decisions
   where evidence_submission_id = '00000000-0000-0000-0000-00000e850001'),
  1, 'starting again does not start a second review');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8e02", "role": "authenticated"}', true);
select throws_ok(
  $$select public.start_review('00000000-0000-0000-0000-00000e850001')$$,
  '23505', null, 'a second reviewer cannot take a review someone holds');
select throws_ok(
  $$select public.release_review('00000000-0000-0000-0000-00000e850001')$$,
  '42501', null, 'a reviewer cannot release another reviewer''s review');
select throws_ok(
  $$select public.record_review_decision('00000000-0000-0000-0000-00000e850001', 'approved', 'Meets the rubric.')$$,
  '42501', null, 'a reviewer cannot decide another reviewer''s review');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8fa1", "role": "authenticated"}', true);
select throws_ok(
  $$select public.release_review('00000000-0000-0000-0000-00000e850001')$$,
  '42501', null, 'a farm cannot release a review');

-- Releasing.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8e01", "role": "authenticated"}', true);
select lives_ok(
  $$select public.release_review('00000000-0000-0000-0000-00000e850001')$$,
  'the reviewer holding a review releases it');
select is(
  (select count(*)::int from public.review_decisions
   where evidence_submission_id = '00000000-0000-0000-0000-00000e850001'),
  0, 'releasing deletes the review in progress');
select lives_ok(
  $$select public.release_review('00000000-0000-0000-0000-00000e850001')$$,
  'releasing again does nothing');
select throws_ok(
  $$select public.record_review_decision('00000000-0000-0000-0000-00000e850001', 'approved', 'Meets the rubric.')$$,
  '55000', null, 'a decision needs a review in progress');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8e02", "role": "authenticated"}', true);
select lives_ok(
  $$select public.start_review('00000000-0000-0000-0000-00000e850001')$$,
  'after a release, another reviewer can start');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8ad1", "role": "authenticated"}', true);
select lives_ok(
  $$select public.release_review('00000000-0000-0000-0000-00000e850001')$$,
  'an administrator releases a stuck review');
select is(
  (select count(*)::int from public.review_decisions
   where evidence_submission_id = '00000000-0000-0000-0000-00000e850001'),
  0, 'the administrator''s release deletes the review in progress');

-- Requesting clarification.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8e01", "role": "authenticated"}', true);
do $$ begin perform public.start_review('00000000-0000-0000-0000-00000e850001'); end $$;
select throws_ok(
  $$select public.record_review_decision('00000000-0000-0000-0000-00000e850001', 'in_progress')$$,
  '22023', null, 'a decision cannot be in progress');
select throws_ok(
  $$select public.record_review_decision('00000000-0000-0000-0000-00000e850001', 'requires_clarification')$$,
  '22023', null, 'a clarification request needs a reason');
select throws_ok(
  $$select public.record_review_decision('00000000-0000-0000-0000-00000e850001', 'rejected', '   ')$$,
  '22023', null, 'a rejection needs a reason that is not blank');
select results_eq(
  $$select decision::text, reason, submitted_at = now()
    from public.record_review_decision('00000000-0000-0000-0000-00000e850001',
      'requires_clarification', '  The photo is too dark ')$$,
  $$values ('requires_clarification', 'The photo is too dark', true)$$,
  'a reviewer requests clarification, and the reason is trimmed');
select is(
  (select status::text from public.evidence_submissions where id = '00000000-0000-0000-0000-00000e850001'),
  'needs_clarification', 'the submission then needs clarification');
select is(
  (select id from public.record_review_decision('00000000-0000-0000-0000-00000e850001',
     'requires_clarification', 'The photo is too dark')),
  (select id from public.review_decisions where evidence_submission_id = '00000000-0000-0000-0000-00000e850001'),
  'repeating the decision returns it');
select is(
  (select count(*)::int from public.review_decisions
   where evidence_submission_id = '00000000-0000-0000-0000-00000e850001'),
  1, 'repeating the decision does not record another');
select throws_ok(
  $$select public.record_review_decision('00000000-0000-0000-0000-00000e850001', 'approved', 'Meets the rubric.')$$,
  '55000', null, 'a finished decision cannot be changed to another outcome');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8e02", "role": "authenticated"}', true);
select throws_ok(
  $$select public.start_review('00000000-0000-0000-0000-00000e850001')$$,
  '55000', null, 'a submission needing clarification cannot be reviewed');

-- Resubmitting and approving.
reset role;
update public.criteria set version = 4 where id = '00000000-0000-0000-0000-00000e8c0001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8fa1", "role": "authenticated"}', true);
select results_eq(
  $$select status::text, criteria_version from public.submit_evidence('00000000-0000-0000-0000-00000e850001')$$,
  $$values ('submitted', 4)$$,
  'a resubmission records the criterion''s current version');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8e02", "role": "authenticated"}', true);
do $$ begin perform public.start_review('00000000-0000-0000-0000-00000e850001'); end $$;
select throws_ok(
  $$select public.record_review_decision('00000000-0000-0000-0000-00000e850001', 'approved', '   ')$$,
  '22023', 'A reason is required', 'approving needs a rationale too (iteration plan 2B)');
select results_eq(
  $$select decision::text, reason from public.record_review_decision('00000000-0000-0000-0000-00000e850001', 'approved', '  Meets the rubric.  ')$$,
  $$values ('approved', 'Meets the rubric.')$$,
  'a reviewer approves with a rationale, trimmed (iteration plan 2B)');
select is(
  (select status::text from public.evidence_submissions where id = '00000000-0000-0000-0000-00000e850001'),
  'approved', 'the submission is then approved');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8fa1", "role": "authenticated"}', true);
select throws_ok(
  $$select public.submit_evidence('00000000-0000-0000-0000-00000e850001')$$,
  '55000', null, 'an approved submission cannot be submitted again');
-- Both rounds finish at the same now() inside this transaction, so this
-- doesn't check their order (review_decisions.test.sql does).
select set_eq(
  $$select decision::text from public.farm_review_decisions('00000000-0000-0000-0000-00000e850001')$$,
  array['requires_clarification', 'approved'],
  'the farm sees both review rounds');

-- Rejecting.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8fb1", "role": "authenticated"}', true);
do $$ begin perform public.submit_evidence('00000000-0000-0000-0000-00000e850003'); end $$;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e8e01", "role": "authenticated"}', true);
do $$ begin perform public.start_review('00000000-0000-0000-0000-00000e850003'); end $$;
select lives_ok(
  $$select public.record_review_decision('00000000-0000-0000-0000-00000e850003', 'rejected', 'Not enough detail')$$,
  'a reviewer rejects a submission with a reason');
select is(
  (select status::text from public.evidence_submissions where id = '00000000-0000-0000-0000-00000e850003'),
  'rejected', 'the submission is then rejected');
select throws_ok(
  $$select public.start_review('00000000-0000-0000-0000-00000e850003')$$,
  '55000', null, 'a rejected submission cannot be reviewed again');

-- Anonymous users can't call any of them.
reset role;
set local role anon;
select throws_ok(
  $$select public.submit_evidence('00000000-0000-0000-0000-00000e850001')$$,
  '42501', null, 'anonymous users cannot submit evidence');
select throws_ok(
  $$select public.start_review('00000000-0000-0000-0000-00000e850001')$$,
  '42501', null, 'anonymous users cannot start a review');
select throws_ok(
  $$select public.release_review('00000000-0000-0000-0000-00000e850001')$$,
  '42501', null, 'anonymous users cannot release a review');
select throws_ok(
  $$select public.record_review_decision('00000000-0000-0000-0000-00000e850001', 'approved', 'Meets the rubric.')$$,
  '42501', null, 'anonymous users cannot record a decision');
reset role;

select * from finish();
rollback;
