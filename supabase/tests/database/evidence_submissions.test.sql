-- Evidence submissions and answers: a farm builds drafts for its own farm and
-- active criteria and edits them only while they're open; reviewers and
-- administrators read submissions past the draft stage; the status and file
-- paths aren't writable from the app (docs/data-model.md, evidence_submissions
-- and evidence_submission_fields). Submitting and reviewing are simulated here
-- by updating the status directly, as the later functions will.
begin;
create extension if not exists pgtap with schema extensions;
select plan(51);

select has_table('public', 'evidence_submissions', 'evidence_submissions exists');
select has_table('public', 'evidence_submission_fields', 'evidence_submission_fields exists');
select enum_has_labels('public', 'evidence_submission_status',
  array['draft', 'submitted', 'needs_clarification', 'approved', 'rejected'],
  'evidence_submission_status has the five states');

-- People: two farms, a reviewer, an administrator, and a community member.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000e5fa1', 'ev-farm-a@example.com', '{"name": "Farm A", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000e5fb1', 'ev-farm-b@example.com', '{"name": "Farm B", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000e5e01', 'ev-reviewer@example.com', '{"name": "Reviewer", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000e5ad1', 'ev-admin@example.com', '{"name": "Admin", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000e5c01', 'ev-member@example.com', '{"name": "Member", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-0000000e5e01';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000e5ad1';
insert into public.farms (id, profile_id, farm_name) values
  ('00000000-0000-0000-0000-00000e5f0a01', '00000000-0000-0000-0000-0000000e5fa1', 'Farm A'),
  ('00000000-0000-0000-0000-00000e5f0b01', '00000000-0000-0000-0000-0000000e5fb1', 'Farm B');
update public.farms set approval_status = true;


-- Criteria: C1 has one field of each type; C2 is another active criterion;
-- C3 is retired.
insert into public.criteria (id, name, active, badge_type_id) values
  ('00000000-0000-0000-0000-00000e5c0001', 'C1', true, 'b4d9e000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-00000e5c0002', 'C2', true, 'b4d9e000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-00000e5c0003', 'C3', false, 'b4d9e000-0000-0000-0000-000000000001');
insert into public.evidence_fields (id, criteria_id, label, field_type, required, position) values
  ('00000000-0000-0000-0000-00000e5d0011', '00000000-0000-0000-0000-00000e5c0001', 'Photo', 'image', true, 0),
  ('00000000-0000-0000-0000-00000e5d0012', '00000000-0000-0000-0000-00000e5c0001', 'Planted on', 'date', true, 1),
  ('00000000-0000-0000-0000-00000e5d0013', '00000000-0000-0000-0000-00000e5c0001', 'Notes', 'text', false, 2),
  ('00000000-0000-0000-0000-00000e5d0014', '00000000-0000-0000-0000-00000e5c0001', 'Soil report', 'file', false, 3),
  ('00000000-0000-0000-0000-00000e5d0021', '00000000-0000-0000-0000-00000e5c0002', 'Statement', 'text', true, 0),
  ('00000000-0000-0000-0000-00000e5d0031', '00000000-0000-0000-0000-00000e5c0003', 'Old field', 'text', true, 0);

set local role authenticated;

-- Farm A starts and edits a draft.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e5fa1", "role": "authenticated"}', true);
select lives_ok(
  $$insert into public.evidence_submissions (farm_id, criteria_id, summary)
    values ('00000000-0000-0000-0000-00000e5f0a01', '00000000-0000-0000-0000-00000e5c0001', 'Cover crops')$$,
  'a farm starts a draft for an active criterion');
select ok(
  (select status = 'draft' and submitted_at is null and criteria_version is null
   from public.evidence_submissions where criteria_id = '00000000-0000-0000-0000-00000e5c0001'),
  'a new submission is an unsubmitted draft');

-- Give the draft a known id for the rest of the file.
reset role;
update public.evidence_submissions set id = '00000000-0000-0000-0000-00000e550001'
where farm_id = '00000000-0000-0000-0000-00000e5f0a01';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e5fa1", "role": "authenticated"}', true);

select throws_ok(
  $$insert into public.evidence_submissions (farm_id, criteria_id)
    values ('00000000-0000-0000-0000-00000e5f0b01', '00000000-0000-0000-0000-00000e5c0002')$$,
  '42501', null, 'a farm cannot start a submission for another farm');
select throws_ok(
  $$insert into public.evidence_submissions (farm_id, criteria_id)
    values ('00000000-0000-0000-0000-00000e5f0a01', '00000000-0000-0000-0000-00000e5c0003')$$,
  '42501', null, 'a farm cannot start a submission for a retired criterion');
select throws_ok(
  $$insert into public.evidence_submissions (farm_id, criteria_id)
    values ('00000000-0000-0000-0000-00000e5f0a01', '00000000-0000-0000-0000-00000e5c0001')$$,
  '23505', null, 'a farm has one open submission per criterion');
select throws_ok(
  $$insert into public.evidence_submissions (farm_id, criteria_id, status)
    values ('00000000-0000-0000-0000-00000e5f0a01', '00000000-0000-0000-0000-00000e5c0002', 'submitted')$$,
  '42501', null, 'a farm cannot choose a submission''s status');
select lives_ok(
  $$update public.evidence_submissions set summary = 'Cover crops on 40 acres'
    where id = '00000000-0000-0000-0000-00000e550001'$$,
  'a farm edits its draft''s summary');
select throws_ok(
  $$update public.evidence_submissions set status = 'submitted'$$,
  '42501', null, 'a farm cannot change the status');
select throws_ok(
  $$update public.evidence_submissions set submitted_at = now(), criteria_version = 1$$,
  '42501', null, 'a farm cannot set the submission time or criterion version');

-- Farm A answers its draft.
select lives_ok(
  $$insert into public.evidence_submission_fields (evidence_submission_id, evidence_field_id, text_value)
    values ('00000000-0000-0000-0000-00000e550001', '00000000-0000-0000-0000-00000e5d0013', 'Rye and vetch')$$,
  'a farm answers a text field');
select lives_ok(
  $$insert into public.evidence_submission_fields (evidence_submission_id, evidence_field_id, date_value)
    values ('00000000-0000-0000-0000-00000e550001', '00000000-0000-0000-0000-00000e5d0012', '2026-03-01')$$,
  'a farm answers a date field');
select lives_ok(
  $$insert into public.evidence_submission_fields (evidence_submission_id, evidence_field_id, description)
    values ('00000000-0000-0000-0000-00000e550001', '00000000-0000-0000-0000-00000e5d0011', 'North field')$$,
  'a farm captions a photo field before uploading');
select throws_ok(
  $$update public.evidence_submission_fields set path = 'somewhere/'$$,
  '42501', null, 'a farm cannot set a file path');
select throws_ok(
  $$update public.evidence_submission_fields set text_value = 'March'
    where evidence_field_id = '00000000-0000-0000-0000-00000e5d0012'$$,
  '23514', null, 'a date field takes only a date');
select throws_ok(
  $$update public.evidence_submission_fields set date_value = '2026-03-01'
    where evidence_field_id = '00000000-0000-0000-0000-00000e5d0013'$$,
  '23514', null, 'a text field takes only text');
select throws_ok(
  $$update public.evidence_submission_fields set text_value = 'A photo'
    where evidence_field_id = '00000000-0000-0000-0000-00000e5d0011'$$,
  '23514', null, 'a photo field takes no text or date');
select throws_ok(
  $$insert into public.evidence_submission_fields (evidence_submission_id, evidence_field_id, text_value)
    values ('00000000-0000-0000-0000-00000e550001', '00000000-0000-0000-0000-00000e5d0021', 'Wrong criterion')$$,
  '23514', null, 'a field from another criterion is rejected');
select lives_ok(
  $$update public.evidence_submission_fields set text_value = 'Rye, vetch, and clover'
    where evidence_field_id = '00000000-0000-0000-0000-00000e5d0013'$$,
  'a farm changes an answer while the draft is open');

-- Other people and the draft.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e5fb1", "role": "authenticated"}', true);
select is((select count(*)::int from public.evidence_submissions where id = '00000000-0000-0000-0000-00000e550001'), 0,
  'another farm cannot see the submission');
select is((select count(*)::int from public.evidence_submission_fields where evidence_submission_id = '00000000-0000-0000-0000-00000e550001'), 0,
  'another farm cannot see its answers');
select throws_ok(
  $$insert into public.evidence_submission_fields (evidence_submission_id, evidence_field_id, text_value)
    values ('00000000-0000-0000-0000-00000e550001', '00000000-0000-0000-0000-00000e5d0013', 'Not mine')$$,
  '42501', null, 'another farm cannot answer it');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e5e01", "role": "authenticated"}', true);
select is((select count(*)::int from public.evidence_submissions where id = '00000000-0000-0000-0000-00000e550001'), 0,
  'reviewers cannot see drafts');
select is((select count(*)::int from public.evidence_submission_fields where evidence_submission_id = '00000000-0000-0000-0000-00000e550001'), 0,
  'reviewers cannot see a draft''s answers');
select throws_ok(
  $$insert into public.evidence_submissions (farm_id, criteria_id)
    values ('00000000-0000-0000-0000-00000e5f0b01', '00000000-0000-0000-0000-00000e5c0002')$$,
  '42501', null, 'reviewers cannot start submissions');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e5ad1", "role": "authenticated"}', true);
select is((select count(*)::int from public.evidence_submissions where id = '00000000-0000-0000-0000-00000e550001'), 0,
  'administrators cannot see drafts');

-- Submitted (as submit_evidence will do).
reset role;
update public.evidence_submissions set status = 'submitted', submitted_at = now(), criteria_version = 1
where id = '00000000-0000-0000-0000-00000e550001';
set local role authenticated;

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e5e01", "role": "authenticated"}', true);
select is((select count(*)::int from public.evidence_submissions where id = '00000000-0000-0000-0000-00000e550001'), 1,
  'reviewers see a submitted submission');
select is((select count(*)::int from public.evidence_submission_fields where evidence_submission_id = '00000000-0000-0000-0000-00000e550001'), 3,
  'and its answers');
update public.evidence_submission_fields set text_value = 'Edited by a reviewer'
where evidence_field_id = '00000000-0000-0000-0000-00000e5d0013';
select is((select text_value from public.evidence_submission_fields where evidence_field_id = '00000000-0000-0000-0000-00000e5d0013'),
  'Rye, vetch, and clover', 'reviewers cannot change answers');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e5ad1", "role": "authenticated"}', true);
select is((select count(*)::int from public.evidence_submissions where id = '00000000-0000-0000-0000-00000e550001'), 1,
  'administrators see a submitted submission');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e5c01", "role": "authenticated"}', true);
select is((select count(*)::int from public.evidence_submissions where id = '00000000-0000-0000-0000-00000e550001'), 0,
  'community members cannot see submissions');
select is((select count(*)::int from public.evidence_submission_fields where evidence_submission_id = '00000000-0000-0000-0000-00000e550001'), 0,
  'community members cannot see answers');

-- The farm can't change a submitted submission.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e5fa1", "role": "authenticated"}', true);
update public.evidence_submissions set summary = 'Changed after submitting'
where id = '00000000-0000-0000-0000-00000e550001';
select is((select summary from public.evidence_submissions where id = '00000000-0000-0000-0000-00000e550001'),
  'Cover crops on 40 acres', 'a submitted summary cannot change');
update public.evidence_submission_fields set text_value = 'Changed after submitting'
where evidence_field_id = '00000000-0000-0000-0000-00000e5d0013';
select is((select text_value from public.evidence_submission_fields where evidence_field_id = '00000000-0000-0000-0000-00000e5d0013'),
  'Rye, vetch, and clover', 'a submitted answer cannot change');
select throws_ok(
  $$insert into public.evidence_submission_fields (evidence_submission_id, evidence_field_id, description)
    values ('00000000-0000-0000-0000-00000e550001', '00000000-0000-0000-0000-00000e5d0014', 'Late report')$$,
  '55000', null, 'a submitted submission takes no new answers');
select throws_ok(
  $$insert into public.evidence_submissions (farm_id, criteria_id)
    values ('00000000-0000-0000-0000-00000e5f0a01', '00000000-0000-0000-0000-00000e5c0001')$$,
  '23505', null, 'no second submission while one waits for review');

-- A clarification request reopens it.
reset role;
update public.evidence_submissions set status = 'needs_clarification'
where id = '00000000-0000-0000-0000-00000e550001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e5fa1", "role": "authenticated"}', true);
select lives_ok(
  $$update public.evidence_submission_fields set text_value = 'Rye, vetch, and clover, planted in March'
    where evidence_field_id = '00000000-0000-0000-0000-00000e5d0013'$$,
  'a farm edits answers after a clarification request');
select is((select text_value from public.evidence_submission_fields where evidence_field_id = '00000000-0000-0000-0000-00000e5d0013'),
  'Rye, vetch, and clover, planted in March', 'and the edit is saved');

-- A rejection is final: the farm starts a new submission.
reset role;
update public.evidence_submissions set status = 'rejected'
where id = '00000000-0000-0000-0000-00000e550001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000e5fa1", "role": "authenticated"}', true);
update public.evidence_submission_fields set text_value = 'Changed after rejection'
where evidence_field_id = '00000000-0000-0000-0000-00000e5d0013';
select is((select text_value from public.evidence_submission_fields where evidence_field_id = '00000000-0000-0000-0000-00000e5d0013'),
  'Rye, vetch, and clover, planted in March', 'a rejected submission cannot change');
select lives_ok(
  $$insert into public.evidence_submissions (farm_id, criteria_id)
    values ('00000000-0000-0000-0000-00000e5f0a01', '00000000-0000-0000-0000-00000e5c0001')$$,
  'after a rejection the farm starts a new submission');

reset role;
set local role anon;
select throws_ok($$select count(*) from public.evidence_submissions$$, '42501', null,
  'anonymous users cannot read submissions');
select throws_ok($$select count(*) from public.evidence_submission_fields$$, '42501', null,
  'anonymous users cannot read answers');
reset role;

-- Rules that hold for every writer.
select throws_ok(
  $$insert into public.evidence_submissions (farm_id, criteria_id, submitted_at)
    values ('00000000-0000-0000-0000-00000e5f0b01', '00000000-0000-0000-0000-00000e5c0002', now())$$,
  '23514', null, 'a draft has no submission time');
select throws_ok(
  $$insert into public.evidence_submissions (farm_id, criteria_id, status)
    values ('00000000-0000-0000-0000-00000e5f0b01', '00000000-0000-0000-0000-00000e5c0002', 'submitted')$$,
  '23514', null, 'a submitted submission has a submission time and criterion version');
select throws_ok(
  $$update public.evidence_submission_fields set description = 'Too late'
    where evidence_submission_id = '00000000-0000-0000-0000-00000e550001'$$,
  '55000', null, 'not even the server changes answers on a closed submission');
select throws_ok(
  $$delete from public.evidence_fields where id = '00000000-0000-0000-0000-00000e5d0013'$$,
  '23503', null, 'a field with answers cannot be deleted');
select throws_ok(
  $$delete from public.criteria where id = '00000000-0000-0000-0000-00000e5c0002'$$,
  '23503', null, 'a criterion with fields or submissions cannot be deleted');

-- Deleting a farm account deletes its submissions and answers.
delete from auth.users where id = '00000000-0000-0000-0000-0000000e5fa1';
select is((select count(*)::int from public.evidence_submissions where farm_id = '00000000-0000-0000-0000-00000e5f0a01'), 0,
  'deleting a farm account deletes its submissions');
select is((select count(*)::int from public.evidence_submission_fields where evidence_submission_id = '00000000-0000-0000-0000-00000e550001'), 0,
  'and their answers');

select * from finish();
rollback;
