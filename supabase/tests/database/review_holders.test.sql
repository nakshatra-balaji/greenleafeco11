-- Review holders: reviewers and administrators get the id and name of the
-- reviewer holding a review in progress, and nothing else from profiles;
-- everyone else gets nothing (docs/api.md §6.3).
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

-- People: a farm, two reviewers, an administrator, and a community member.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000f0fa1', 'rh-farm@example.com', '{"name": "Farm Owner", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000f0e01', 'rh-reviewer1@example.com', '{"name": "Riley Reviewer", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000f0e02', 'rh-reviewer2@example.com', '{"name": "Sam Second", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000f0ad1', 'rh-admin@example.com', '{"name": "Admin", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000f0c01', 'rh-member@example.com', '{"name": "Member", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'reviewer'
where id in ('00000000-0000-0000-0000-0000000f0e01', '00000000-0000-0000-0000-0000000f0e02');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000f0ad1';
insert into public.farms (id, profile_id, farm_name) values
  ('00000000-0000-0000-0000-00000f0f0a01', '00000000-0000-0000-0000-0000000f0fa1', 'Holder Farm');
update public.farms set approval_status = true;

insert into public.criteria (id, name, badge_type_id) values
  ('00000000-0000-0000-0000-00000f0c0001', 'C1', 'b4d9e000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-00000f0c0002', 'C2', 'b4d9e000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-00000f0c0003', 'C3', 'b4d9e000-0000-0000-0000-000000000001');

-- S1 is submitted and held by reviewer 1, after reviewer 2 asked for
-- clarification; S2 is submitted with nobody reviewing it; S3 was approved
-- by reviewer 1.
insert into public.evidence_submissions (id, farm_id, criteria_id, status, submitted_at, criteria_version) values
  ('00000000-0000-0000-0000-00000f050001', '00000000-0000-0000-0000-00000f0f0a01', '00000000-0000-0000-0000-00000f0c0001', 'submitted', now(), 1),
  ('00000000-0000-0000-0000-00000f050002', '00000000-0000-0000-0000-00000f0f0a01', '00000000-0000-0000-0000-00000f0c0002', 'submitted', now(), 1),
  ('00000000-0000-0000-0000-00000f050003', '00000000-0000-0000-0000-00000f0f0a01', '00000000-0000-0000-0000-00000f0c0003', 'approved', now(), 1);
insert into public.review_decisions (id, evidence_submission_id, reviewer_id, decision, reason, submitted_at) values
  ('00000000-0000-0000-0000-00000f0d0001', '00000000-0000-0000-0000-00000f050001', '00000000-0000-0000-0000-0000000f0e02',
   'requires_clarification', 'Add a photo', now() - interval '1 day'),
  ('00000000-0000-0000-0000-00000f0d0003', '00000000-0000-0000-0000-00000f050003', '00000000-0000-0000-0000-0000000f0e01',
   'approved', 'Meets the rubric.', now());
insert into public.review_decisions (id, evidence_submission_id, reviewer_id) values
  ('00000000-0000-0000-0000-00000f0d0002', '00000000-0000-0000-0000-00000f050001', '00000000-0000-0000-0000-0000000f0e01');

select ok(
  (select proargnames = array['p_submission_ids', 'evidence_submission_id', 'reviewer_id', 'reviewer_name']
   from pg_proc where proname = 'review_holders'),
  'the function returns only the holder''s id and name');

set local role authenticated;

-- Another reviewer.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000f0e02", "role": "authenticated"}', true);
select results_eq(
  $$select evidence_submission_id, reviewer_id, reviewer_name
    from public.review_holders(array['00000000-0000-0000-0000-00000f050001', '00000000-0000-0000-0000-00000f050002',
                                     '00000000-0000-0000-0000-00000f050003']::uuid[])$$,
  $$values ('00000000-0000-0000-0000-00000f050001'::uuid, '00000000-0000-0000-0000-0000000f0e01'::uuid, 'Riley Reviewer')$$,
  'another reviewer gets the holder''s name, and nothing for unreviewed or decided submissions');
select is(
  (select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-0000000f0e01'),
  0, 'that reviewer still can''t read the holder''s profile directly');

-- The holder.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000f0e01", "role": "authenticated"}', true);
select is(
  (select reviewer_name from public.review_holders(array['00000000-0000-0000-0000-00000f050001']::uuid[])),
  'Riley Reviewer', 'the holder gets their own name');

-- An administrator.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000f0ad1", "role": "authenticated"}', true);
select is(
  (select reviewer_name from public.review_holders(array['00000000-0000-0000-0000-00000f050001']::uuid[])),
  'Riley Reviewer', 'an administrator gets the holder''s name');

-- The farm and a community member.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000f0fa1", "role": "authenticated"}', true);
select is(
  (select count(*)::int from public.review_holders(array['00000000-0000-0000-0000-00000f050001']::uuid[])),
  0, 'the farm gets nothing');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000f0c01", "role": "authenticated"}', true);
select is(
  (select count(*)::int from public.review_holders(array['00000000-0000-0000-0000-00000f050001']::uuid[])),
  0, 'a community member gets nothing');

-- Releasing the review: nobody holds it any more.
reset role;
delete from public.review_decisions where id = '00000000-0000-0000-0000-00000f0d0002';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000f0e02", "role": "authenticated"}', true);
select is(
  (select count(*)::int from public.review_holders(array['00000000-0000-0000-0000-00000f050001']::uuid[])),
  0, 'a released review has no holder');

-- Signed out.
reset role;
set local role anon;
select throws_ok(
  $$select * from public.review_holders(array['00000000-0000-0000-0000-00000f050001']::uuid[])$$,
  '42501', null, 'signed-out callers can''t call it');

select * from finish();
rollback;
