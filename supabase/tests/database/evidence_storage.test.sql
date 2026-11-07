-- Evidence storage: both buckets are private; a farm uploads only to its own
-- staging folder and nobody reads staging; in the final bucket a file is
-- readable exactly when its submission is, and nobody writes there from the
-- app (docs/data-model.md, File storage). File sizes and types are enforced by
-- the Storage service, not the database, so they're checked by hand.
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

select results_eq(
  $$select id, public, file_size_limit, allowed_mime_types from storage.buckets
    where id in ('evidence', 'evidence-staging') order by id$$,
  $$values ('evidence'::text, false, 10485760::bigint, array['image/jpeg', 'application/pdf']),
           ('evidence-staging'::text, false, 10485760::bigint, array['image/jpeg', 'application/pdf'])$$,
  'both buckets are private and take JPEGs and PDFs up to 10 MB');

-- People: two farms, a reviewer, an administrator, and a community member.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000ebfa1', 'st-farm-a@example.com', '{"name": "Farm A", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000ebfb1', 'st-farm-b@example.com', '{"name": "Farm B", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000ebe01', 'st-reviewer@example.com', '{"name": "Reviewer", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000ebad1', 'st-admin@example.com', '{"name": "Admin", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000ebc01', 'st-member@example.com', '{"name": "Member", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-0000000ebe01';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000ebad1';
insert into public.farms (id, profile_id, farm_name) values
  ('00000000-0000-0000-0000-00000ebf0a01', '00000000-0000-0000-0000-0000000ebfa1', 'Farm A'),
  ('00000000-0000-0000-0000-00000ebf0b01', '00000000-0000-0000-0000-0000000ebfb1', 'Farm B');
insert into public.criteria (id, name) values
  ('00000000-0000-0000-0000-00000ebc0001', 'C1'),
  ('00000000-0000-0000-0000-00000ebc0002', 'C2');

-- S1 is Farm A's draft; S2 is Farm A's, submitted; S3 is Farm B's, submitted.
insert into public.evidence_submissions (id, farm_id, criteria_id, status, submitted_at, criteria_version) values
  ('00000000-0000-0000-0000-00000eb50001', '00000000-0000-0000-0000-00000ebf0a01', '00000000-0000-0000-0000-00000ebc0001', 'draft', null, null),
  ('00000000-0000-0000-0000-00000eb50002', '00000000-0000-0000-0000-00000ebf0a01', '00000000-0000-0000-0000-00000ebc0002', 'submitted', now(), 1),
  ('00000000-0000-0000-0000-00000eb50003', '00000000-0000-0000-0000-00000ebf0b01', '00000000-0000-0000-0000-00000ebc0001', 'submitted', now(), 1);

-- Files, as the upload function would store them, plus one whose farm folder
-- doesn't match its submission's farm, and a staging upload by Farm A.
insert into storage.objects (bucket_id, name) values
  ('evidence', '00000000-0000-0000-0000-00000ebf0a01/00000000-0000-0000-0000-00000eb50001/f1/draft.jpg'),
  ('evidence', '00000000-0000-0000-0000-00000ebf0a01/00000000-0000-0000-0000-00000eb50002/f1/submitted.jpg'),
  ('evidence', '00000000-0000-0000-0000-00000ebf0b01/00000000-0000-0000-0000-00000eb50003/f1/farm-b.pdf'),
  ('evidence', '00000000-0000-0000-0000-00000ebf0b01/00000000-0000-0000-0000-00000eb50002/f1/mismatched.jpg'),
  ('evidence-staging', '00000000-0000-0000-0000-0000000ebfa1/00000000-0000-0000-0000-000000000001');

set local role authenticated;

-- Farm A reads its own files, drafts included, and uploads only to its own
-- staging folder.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000ebfa1", "role": "authenticated"}', true);
select set_eq(
  $$select name from storage.objects where bucket_id = 'evidence'$$,
  array['00000000-0000-0000-0000-00000ebf0a01/00000000-0000-0000-0000-00000eb50001/f1/draft.jpg',
        '00000000-0000-0000-0000-00000ebf0a01/00000000-0000-0000-0000-00000eb50002/f1/submitted.jpg'],
  'a farm reads its own evidence files, drafts included, and no one else''s');
select is(
  (select count(*)::int from storage.objects where bucket_id = 'evidence-staging'),
  0, 'a farm cannot read staging, even its own upload');
select lives_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('evidence-staging', '00000000-0000-0000-0000-0000000ebfa1/00000000-0000-0000-0000-000000000002')$$,
  'a farm uploads to its own staging folder');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('evidence-staging', '00000000-0000-0000-0000-0000000ebfb1/00000000-0000-0000-0000-000000000003')$$,
  '42501', null, 'a farm cannot upload to another account''s staging folder');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('evidence-staging', '00000000-0000-0000-0000-0000000ebfa1/extra/00000000-0000-0000-0000-000000000004')$$,
  '42501', null, 'a farm uploads only directly under its staging folder');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('evidence', '00000000-0000-0000-0000-00000ebf0a01/00000000-0000-0000-0000-00000eb50001/f1/direct.jpg')$$,
  '42501', null, 'a farm cannot upload to the final bucket, even its own folder');
update storage.objects set name = name || '.moved' where bucket_id = 'evidence';
reset role;
select is(
  (select count(*)::int from storage.objects where bucket_id = 'evidence' and name like '%.moved'),
  0, 'a farm cannot change its evidence files');
set local role authenticated;

-- Farm B reads only its own, not the file filed under its folder for Farm
-- A's submission.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000ebfb1", "role": "authenticated"}', true);
select set_eq(
  $$select name from storage.objects where bucket_id = 'evidence'$$,
  array['00000000-0000-0000-0000-00000ebf0b01/00000000-0000-0000-0000-00000eb50003/f1/farm-b.pdf'],
  'a file is readable only if its submission belongs to the farm in its path');

-- Reviewers and administrators read files of submissions past the draft
-- stage, and can't upload.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000ebe01", "role": "authenticated"}', true);
select set_eq(
  $$select name from storage.objects where bucket_id = 'evidence'$$,
  array['00000000-0000-0000-0000-00000ebf0a01/00000000-0000-0000-0000-00000eb50002/f1/submitted.jpg',
        '00000000-0000-0000-0000-00000ebf0b01/00000000-0000-0000-0000-00000eb50003/f1/farm-b.pdf'],
  'a reviewer reads files of submitted submissions, not drafts');
select is(
  (select count(*)::int from storage.objects where bucket_id = 'evidence-staging'),
  0, 'a reviewer cannot read staging');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('evidence-staging', '00000000-0000-0000-0000-0000000ebe01/00000000-0000-0000-0000-000000000005')$$,
  '42501', null, 'a reviewer cannot upload to staging');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('evidence', '00000000-0000-0000-0000-00000ebf0a01/00000000-0000-0000-0000-00000eb50002/f1/reviewer.jpg')$$,
  '42501', null, 'a reviewer cannot upload to the final bucket');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000ebad1", "role": "authenticated"}', true);
select is(
  (select count(*)::int from storage.objects where bucket_id = 'evidence'),
  2, 'an administrator reads the same files as a reviewer');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('evidence', '00000000-0000-0000-0000-00000ebf0a01/00000000-0000-0000-0000-00000eb50002/f1/admin.jpg')$$,
  '42501', null, 'an administrator cannot upload to the final bucket');

-- Community members and anonymous users get nothing.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000ebc01", "role": "authenticated"}', true);
select is(
  (select count(*)::int from storage.objects where bucket_id in ('evidence', 'evidence-staging')),
  0, 'a community member reads no evidence files');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('evidence-staging', '00000000-0000-0000-0000-0000000ebc01/00000000-0000-0000-0000-000000000006')$$,
  '42501', null, 'a community member cannot upload to staging');

reset role;
set local role anon;
select is(
  (select count(*)::int from storage.objects where bucket_id in ('evidence', 'evidence-staging')),
  0, 'anonymous users read no evidence files');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('evidence-staging', 'anon/00000000-0000-0000-0000-000000000007')$$,
  '42501', null, 'anonymous users cannot upload');
reset role;

-- Nobody deletes files with SQL; Storage blocks it, so removal goes through
-- the server (step 2.4).
select throws_ok(
  $$delete from storage.objects where bucket_id = 'evidence'$$,
  '42501', null, 'files cannot be deleted directly from the database');

select * from finish();
rollback;
