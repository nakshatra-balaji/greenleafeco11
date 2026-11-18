-- Review decisions: reviewers and administrators read every decision; a farm
-- reads only finished decisions on its own submissions, without the reviewer;
-- nobody writes from the app; finished decisions never change
-- (docs/data-model.md, review_decisions). Starting and finishing reviews are
-- simulated here by writing directly, as the later functions will.
begin;
create extension if not exists pgtap with schema extensions;
select plan(37);

select has_table('public', 'review_decisions', 'review_decisions exists');
select enum_has_labels('public', 'review_decision_outcome',
  array['approved', 'rejected', 'requires_clarification', 'in_progress'],
  'review_decision_outcome has the four outcomes');

-- People: two farms, two reviewers, an administrator, and a community member.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000e7fa1', 'rd-farm-a@example.com', '{"name": "Farm A", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000e7fb1', 'rd-farm-b@example.com', '{"name": "Farm B", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000e7e01', 'rd-reviewer-1@example.com', '{"name": "Reviewer 1", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000e7e02', 'rd-reviewer-2@example.com', '{"name": "Reviewer 2", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000e7ad1', 'rd-admin@example.com', '{"name": "Admin", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000e7c01', 'rd-member@example.com', '{"name": "Member", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'reviewer'
where id in ('00000000-0000-0000-0000-0000000e7e01', '00000000-0000-0000-0000-0000000e7e02');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000e7ad1';
insert into public.farms (id, profile_id, farm_name) values
  ('00000000-0000-0000-0000-00000e7f0a01', '00000000-0000-0000-0000-0000000e7fa1', 'Farm A'),
  ('00000000-0000-0000-0000-00000e7f0b01', '00000000-0000-0000-0000-0000000e7fb1', 'Farm B');
update public.farms set approval_status = true;

insert into public.criteria (id, name, badge_type_id) values
  ('00000000-0000-0000-0000-00000e7c0001', 'C1', 'b4d9e000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-00000e7c0002', 'C2', 'b4d9e000-0000-0000-0000-000000000001');

-- S1 is Farm A's, resubmitted after a clarification request; S2 is Farm B's.
insert into public.evidence_submissions (id, farm_id, criteria_id, status, submitted_at, criteria_version) values
  ('00000000-0000-0000-0000-00000e750001', '00000000-0000-0000-0000-00000e7f0a01', '00000000-0000-0000-0000-00000e7c0001', 'submitted', now(), 1),
  ('00000000-0000-0000-0000-00000e750002', '00000000-0000-0000-0000-00000e7f0b01', '00000000-0000-0000-0000-00000e7c0001', 'submitted', now(), 1);

-- S1: reviewer 1 asked for clarification, and reviewer 2 has the resubmission
-- in progress.
insert into public.review_decisions (id, evidence_submission_id, reviewer_id, decision, reason, submitted_at) values
  ('00000000-0000-0000-0000-00000e7d0001', '00000000-0000-0000-0000-00000e750001', '00000000-0000-0000-0000-0000000e7e01',
   'requires_clarification', 'The photo is too dark', '2026-11-01 12:00+00');
insert into public.review_decisions (id, evidence_submission_id, reviewer_id) values
  ('00000000-0000-0000-0000-00000e7d0002', '00000000-0000-0000-0000-00000e750001', '00000000-0000-0000-0000-0000000e7e02');

-- Rules on every writer.
select throws_ok(
  $$insert into public.review_decisions (evidence_submission_id, reviewer_id, decision, submitted_at)
    values ('00000000-0000-0000-0000-00000e750002', '00000000-0000-0000-0000-0000000e7e01', 'approved', now())$$,
  '23514', null, 'an approval needs a reason too (iteration plan 2B)');
select lives_ok(
  $$insert into public.review_decisions (id, evidence_submission_id, reviewer_id, decision, reason, submitted_at)
    values ('00000000-0000-0000-0000-00000e7d0003', '00000000-0000-0000-0000-00000e750002',
            '00000000-0000-0000-0000-0000000e7e01', 'approved', 'Meets the rubric.', now())$$,
  'an approval with a reason is recorded');
select ok(
  (select decision = 'in_progress' and submitted_at is null and reason is null
   from public.review_decisions where id = '00000000-0000-0000-0000-00000e7d0002'),
  'a new decision is an unfinished review');
select throws_ok(
  $$insert into public.review_decisions (evidence_submission_id, reviewer_id)
    values ('00000000-0000-0000-0000-00000e750001', '00000000-0000-0000-0000-0000000e7e01')$$,
  '23505', null, 'a submission has one review in progress at a time');
select throws_ok(
  $$insert into public.review_decisions (evidence_submission_id, reviewer_id, decision)
    values ('00000000-0000-0000-0000-00000e750002', '00000000-0000-0000-0000-0000000e7e01', 'approved')$$,
  '23514', null, 'a finished decision has a finish time');
select throws_ok(
  $$insert into public.review_decisions (evidence_submission_id, reviewer_id, submitted_at)
    values ('00000000-0000-0000-0000-00000e750002', '00000000-0000-0000-0000-0000000e7e01', now())$$,
  '23514', null, 'a review in progress has no finish time');
select throws_ok(
  $$insert into public.review_decisions (evidence_submission_id, reviewer_id, decision, submitted_at)
    values ('00000000-0000-0000-0000-00000e750002', '00000000-0000-0000-0000-0000000e7e01', 'rejected', now())$$,
  '23514', null, 'a rejection needs a reason');
select throws_ok(
  $$insert into public.review_decisions (evidence_submission_id, reviewer_id, decision, reason, submitted_at)
    values ('00000000-0000-0000-0000-00000e750002', '00000000-0000-0000-0000-0000000e7e01',
            'requires_clarification', '   ', now())$$,
  '23514', null, 'a clarification request needs a reason that isn''t blank');
select throws_ok(
  $$update public.review_decisions set reason = 'Looks fine'
    where id = '00000000-0000-0000-0000-00000e7d0001'$$,
  '55000', null, 'a finished decision''s reason can''t change');
select throws_ok(
  $$update public.review_decisions set decision = 'in_progress', submitted_at = null
    where id = '00000000-0000-0000-0000-00000e7d0003'$$,
  '55000', null, 'a finished decision can''t be reopened');

set local role authenticated;

-- Reviewers and administrators read every decision, including who made it,
-- but can't write.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e7e01", "role": "authenticated"}', true);
-- Counting only this file's reviewers, since seed data may have decisions too.
select is((select count(*)::int from public.review_decisions
   where reviewer_id in ('00000000-0000-0000-0000-0000000e7e01', '00000000-0000-0000-0000-0000000e7e02')), 3, 'a reviewer reads every decision');
select is(
  (select reviewer_id from public.review_decisions where id = '00000000-0000-0000-0000-00000e7d0002'),
  '00000000-0000-0000-0000-0000000e7e02'::uuid,
  'a reviewer sees who holds a review');
select throws_ok(
  $$insert into public.review_decisions (evidence_submission_id, reviewer_id)
    values ('00000000-0000-0000-0000-00000e750002', '00000000-0000-0000-0000-0000000e7e01')$$,
  '42501', null, 'a reviewer cannot start a review directly');
select throws_ok(
  $$update public.review_decisions set decision = 'approved', submitted_at = now()
    where id = '00000000-0000-0000-0000-00000e7d0002'$$,
  '42501', null, 'a reviewer cannot finish a review directly');
select throws_ok(
  $$delete from public.review_decisions where id = '00000000-0000-0000-0000-00000e7d0002'$$,
  '42501', null, 'a reviewer cannot release a review directly');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e7ad1", "role": "authenticated"}', true);
select is((select count(*)::int from public.review_decisions
   where reviewer_id in ('00000000-0000-0000-0000-0000000e7e01', '00000000-0000-0000-0000-0000000e7e02')), 3, 'an administrator reads every decision');
select throws_ok(
  $$delete from public.review_decisions where id = '00000000-0000-0000-0000-00000e7d0002'$$,
  '42501', null, 'an administrator cannot release a review directly');

-- A farm reads only its finished decisions, through the function, without the
-- reviewer.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e7fa1", "role": "authenticated"}', true);
select is((select count(*)::int from public.review_decisions), 0, 'a farm cannot read the decisions table');
select results_eq(
  $$select id, decision::text, reason, submitted_at
    from public.farm_review_decisions('00000000-0000-0000-0000-00000e750001')$$,
  $$values ('00000000-0000-0000-0000-00000e7d0001'::uuid, 'requires_clarification',
            'The photo is too dark', '2026-11-01 12:00+00'::timestamptz)$$,
  'a farm reads its finished decisions, and not a review in progress');
select ok(
  not exists (
    select 1 from pg_proc
    where proname = 'farm_review_decisions' and 'reviewer_id' = any(proargnames)
  ),
  'the farm''s view of its decisions has no reviewer');
select is(
  (select count(*)::int from public.farm_review_decisions('00000000-0000-0000-0000-00000e750002')),
  0, 'a farm cannot read decisions on another farm''s submission');
select throws_ok(
  $$insert into public.review_decisions (evidence_submission_id, reviewer_id)
    values ('00000000-0000-0000-0000-00000e750002', '00000000-0000-0000-0000-0000000e7fa1')$$,
  '42501', null, 'a farm cannot write decisions');

-- Reviewers use the table, not the farm function; community members get
-- nothing either way.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e7e01", "role": "authenticated"}', true);
select is(
  (select count(*)::int from public.farm_review_decisions('00000000-0000-0000-0000-00000e750001')),
  0, 'the farm function returns nothing to a reviewer');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e7c01", "role": "authenticated"}', true);
select is((select count(*)::int from public.review_decisions), 0, 'a community member cannot read decisions');
select is(
  (select count(*)::int from public.farm_review_decisions('00000000-0000-0000-0000-00000e750001')),
  0, 'the farm function returns nothing to a community member');

reset role;
set local role anon;
select throws_ok(
  $$select count(*) from public.review_decisions$$,
  '42501', null, 'anonymous users cannot read decisions');
select throws_ok(
  $$select * from public.farm_review_decisions('00000000-0000-0000-0000-00000e750001')$$,
  '42501', null, 'anonymous users cannot call the farm function');
reset role;

-- Finishing the review in progress, as the review function will. The farm then
-- sees both rounds, oldest first.
select lives_ok(
  $$update public.review_decisions set decision = 'approved', reason = 'Meets the rubric.', submitted_at = '2026-11-05 12:00+00'
    where id = '00000000-0000-0000-0000-00000e7d0002'$$,
  'a review in progress can be finished');
select is(
  (select count(*)::int from public.review_decisions
   where evidence_submission_id = '00000000-0000-0000-0000-00000e750001' and decision = 'in_progress'),
  0, 'finishing a review leaves none in progress');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e7fa1", "role": "authenticated"}', true);
select results_eq(
  $$select decision::text from public.farm_review_decisions('00000000-0000-0000-0000-00000e750001')$$,
  array['requires_clarification', 'approved'],
  'a farm sees a decision once it''s finished, after the earlier round');
reset role;

-- Releasing deletes only the unfinished decision; a new review can then start.
insert into public.evidence_submissions (id, farm_id, criteria_id, status, submitted_at, criteria_version) values
  ('00000000-0000-0000-0000-00000e750003', '00000000-0000-0000-0000-00000e7f0b01',
   '00000000-0000-0000-0000-00000e7c0002', 'submitted', now(), 1);
insert into public.review_decisions (id, evidence_submission_id, reviewer_id) values
  ('00000000-0000-0000-0000-00000e7d0004', '00000000-0000-0000-0000-00000e750003', '00000000-0000-0000-0000-0000000e7e01');
delete from public.review_decisions where id = '00000000-0000-0000-0000-00000e7d0004';
select lives_ok(
  $$insert into public.review_decisions (evidence_submission_id, reviewer_id)
    values ('00000000-0000-0000-0000-00000e750003', '00000000-0000-0000-0000-0000000e7e02')$$,
  'after a release, another reviewer can start');

-- Deletion.
select throws_ok(
  $$delete from auth.users where id = '00000000-0000-0000-0000-0000000e7e02'$$,
  '23503', null, 'a reviewer with decisions cannot be deleted');
delete from public.evidence_submissions where id = '00000000-0000-0000-0000-00000e750001';
select is(
  (select count(*)::int from public.review_decisions
   where evidence_submission_id = '00000000-0000-0000-0000-00000e750001'),
  0, 'deleting a submission deletes its decisions');
select lives_ok(
  $$delete from auth.users where id = '00000000-0000-0000-0000-0000000e7fb1'$$,
  'deleting a farm account deletes its submissions'' decisions, finished ones included');
select is((select count(*)::int from public.review_decisions
   where reviewer_id in ('00000000-0000-0000-0000-0000000e7e01', '00000000-0000-0000-0000-0000000e7e02')), 0, 'no decisions remain after both deletions');

select * from finish();
rollback;
