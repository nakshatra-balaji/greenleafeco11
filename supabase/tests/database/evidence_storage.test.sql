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
update public.farms set approval_status = true;

insert into public.criteria (id, name, badge_type_id) values
  ('00000000-0000-0000-0000-00000ebc0001', 'C1', 'b4d9e000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-00000ebc0002', 'C2', 'b4d9e000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-00000ebc0003', 'C3', 'b4d9e000-0000-0000-0000-000000000001');
insert into public.evidence_fields (id, criteria_id, label, field_type, position) values
  ('00000000-0000-0000-0000-00000ebd0001', '00000000-0000-0000-0000-00000ebc0001', 'Photo', 'image', 0),
  ('00000000-0000-0000-0000-00000ebd0002', '00000000-0000-0000-0000-00000ebc0002', 'Photo', 'image', 0),
  ('00000000-0000-0000-0000-00000ebd0003', '00000000-0000-0000-0000-00000ebc0003', 'Photo', 'image', 0);

-- S1 is Farm A's draft; S2 is Farm A's, submitted; S3 is Farm B's,
-- submitted; S4 starts as Farm A's draft and is then moved to Farm B, so its
-- file is filed under the wrong farm. Files can be stored only while a
-- submission is open (evidence_upload), so each is stored first, as the
-- upload function would, and the submission closed afterwards.
insert into public.evidence_submissions (id, farm_id, criteria_id) values
  ('00000000-0000-0000-0000-00000eb50001', '00000000-0000-0000-0000-00000ebf0a01', '00000000-0000-0000-0000-00000ebc0001'),
  ('00000000-0000-0000-0000-00000eb50002', '00000000-0000-0000-0000-00000ebf0a01', '00000000-0000-0000-0000-00000ebc0002'),
  ('00000000-0000-0000-0000-00000eb50003', '00000000-0000-0000-0000-00000ebf0b01', '00000000-0000-0000-0000-00000ebc0001'),
  ('00000000-0000-0000-0000-00000eb50004', '00000000-0000-0000-0000-00000ebf0a01', '00000000-0000-0000-0000-00000ebc0003');
insert into storage.objects (bucket_id, name) values
  ('evidence', '00000000-0000-0000-0000-00000ebf0a01/00000000-0000-0000-0000-00000eb50001/00000000-0000-0000-0000-00000ebd0001/00000000-0000-0000-0000-0000000eba01.jpg'),
  ('evidence', '00000000-0000-0000-0000-00000ebf0a01/00000000-0000-0000-0000-00000eb50002/00000000-0000-0000-0000-00000ebd0002/00000000-0000-0000-0000-0000000eba02.jpg'),
  ('evidence', '00000000-0000-0000-0000-00000ebf0b01/00000000-0000-0000-0000-00000eb50003/00000000-0000-0000-0000-00000ebd0001/00000000-0000-0000-0000-0000000eba03.jpg'),
  ('evidence', '00000000-0000-0000-0000-00000ebf0a01/00000000-0000-0000-0000-00000eb50004/00000000-0000-0000-0000-00000ebd0003/00000000-0000-0000-0000-0000000eba04.jpg'),
  ('evidence-staging', '00000000-0000-0000-0000-0000000ebfa1/00000000-0000-0000-0000-000000000001');
update public.evidence_submissions set status = 'submitted', submitted_at = now(), criteria_version = 1
where id in ('00000000-0000-0000-0000-00000eb50002', '00000000-0000-0000-0000-00000eb50003');
update public.evidence_submissions
set farm_id = '00000000-0000-0000-0000-00000ebf0b01', status = 'submitted', submitted_at = now(), criteria_version = 1
where id = '00000000-0000-0000-0000-00000eb50004';

set local role authenticated;

-- Farm A reads its own files, drafts included, and uploads only to its own
-- staging folder.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000ebfa1", "role": "authenticated"}', true);
select set_eq(
  $$select name from storage.objects where bucket_id = 'evidence'$$,
  array['00000000-0000-0000-0000-00000ebf0a01/00000000-0000-0000-0000-00000eb50001/00000000-0000-0000-0000-00000ebd0001/00000000-0000-0000-0000-0000000eba01.jpg',
        '00000000-0000-0000-0000-00000ebf0a01/00000000-0000-0000-0000-00000eb50002/00000000-0000-0000-0000-00000ebd0002/00000000-0000-0000-0000-0000000eba02.jpg'],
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
    values ('evidence', '00000000-0000-0000-0000-00000ebf0a01/00000000-0000-0000-0000-00000eb50001/00000000-0000-0000-0000-00000ebd0001/00000000-0000-0000-0000-0000000eba05.jpg')$$,
  '42501', null, 'a farm cannot upload to the final bucket, even its own folder');
update storage.objects set name = name || '.moved' where bucket_id = 'evidence';
reset role;
select is(
  (select count(*)::int from storage.objects where bucket_id = 'evidence' and name like '%.moved'),
  0, 'a farm cannot change its evidence files');
set local role authenticated;

-- Farm B reads only its own, not the file of its submission S4 that's filed
-- under Farm A's folder.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000ebfb1", "role": "authenticated"}', true);
select set_eq(
  $$select name from storage.objects where bucket_id = 'evidence'$$,
  array['00000000-0000-0000-0000-00000ebf0b01/00000000-0000-0000-0000-00000eb50003/00000000-0000-0000-0000-00000ebd0001/00000000-0000-0000-0000-0000000eba03.jpg'],
  'a file is readable only if its submission belongs to the farm in its path');

-- Reviewers and administrators read files of submissions past the draft
-- stage, and can't upload. They can read every farm's files, so these checks
-- look only at this test's two farms: a local database may hold other files.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000ebe01", "role": "authenticated"}', true);
select set_eq(
  $$select name from storage.objects where bucket_id = 'evidence'
      and split_part(name, '/', 1) in ('00000000-0000-0000-0000-00000ebf0a01', '00000000-0000-0000-0000-00000ebf0b01')$$,
  array['00000000-0000-0000-0000-00000ebf0a01/00000000-0000-0000-0000-00000eb50002/00000000-0000-0000-0000-00000ebd0002/00000000-0000-0000-0000-0000000eba02.jpg',
        '00000000-0000-0000-0000-00000ebf0b01/00000000-0000-0000-0000-00000eb50003/00000000-0000-0000-0000-00000ebd0001/00000000-0000-0000-0000-0000000eba03.jpg'],
  'a reviewer reads files of submitted submissions, not drafts or files filed under the wrong farm');
select is(
  (select count(*)::int from storage.objects where bucket_id = 'evidence-staging'),
  0, 'a reviewer cannot read staging');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('evidence-staging', '00000000-0000-0000-0000-0000000ebe01/00000000-0000-0000-0000-000000000005')$$,
  '42501', null, 'a reviewer cannot upload to staging');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('evidence', '00000000-0000-0000-0000-00000ebf0a01/00000000-0000-0000-0000-00000eb50001/00000000-0000-0000-0000-00000ebd0001/00000000-0000-0000-0000-0000000eba06.jpg')$$,
  '42501', null, 'a reviewer cannot upload to the final bucket');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000ebad1", "role": "authenticated"}', true);
select is(
  (select count(*)::int from storage.objects where bucket_id = 'evidence'
     and split_part(name, '/', 1) in ('00000000-0000-0000-0000-00000ebf0a01', '00000000-0000-0000-0000-00000ebf0b01')),
  2, 'an administrator reads the same files as a reviewer');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('evidence', '00000000-0000-0000-0000-00000ebf0a01/00000000-0000-0000-0000-00000eb50001/00000000-0000-0000-0000-00000ebd0001/00000000-0000-0000-0000-0000000eba07.jpg')$$,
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
