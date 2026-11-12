-- Viewing and removing evidence files (docs/api.md §7.3 and §7.4):
-- evidence_files, which lists the files of a submission the caller can read;
-- check_evidence_removal, which the upload function calls as the farm before
-- removing a file; and the trigger that refuses removing or moving a file once
-- its submission is under review. Two requests at the same moment can't be
-- tested here, since pgTAP runs in a single session; they're checked
-- separately with two sessions.
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

-- People: two farms, a reviewer, an administrator, and a community member.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000efa01', 'files-farm-a@example.com', '{"name": "Farm A", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000efb01', 'files-farm-b@example.com', '{"name": "Farm B", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000efe01', 'files-reviewer@example.com', '{"name": "Reviewer", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000efd01', 'files-admin@example.com', '{"name": "Admin", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000efc01', 'files-member@example.com', '{"name": "Member", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-0000000efe01';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000efd01';
insert into public.farms (id, profile_id, farm_name) values
  ('00000000-0000-0000-0000-00000ef00a01', '00000000-0000-0000-0000-0000000efa01', 'Farm A'),
  ('00000000-0000-0000-0000-00000ef00b01', '00000000-0000-0000-0000-0000000efb01', 'Farm B');
update public.farms set approval_status = true;


-- Criteria: C1 has a required photo field and an optional PDF and text
-- field; C2 has a required photo field.
insert into public.criteria (id, name, badge_type_id) values
  ('00000000-0000-0000-0000-00000ef0c001', 'C1', 'b4d9e000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-00000ef0c002', 'C2', 'b4d9e000-0000-0000-0000-000000000001');
insert into public.evidence_fields (id, criteria_id, label, field_type, position, required) values
  ('00000000-0000-0000-0000-00000ef0d011', '00000000-0000-0000-0000-00000ef0c001', 'Photo', 'image', 0, true),
  ('00000000-0000-0000-0000-00000ef0d012', '00000000-0000-0000-0000-00000ef0c001', 'Report', 'file', 1, false),
  ('00000000-0000-0000-0000-00000ef0d013', '00000000-0000-0000-0000-00000ef0c001', 'Notes', 'text', 2, false),
  ('00000000-0000-0000-0000-00000ef0d021', '00000000-0000-0000-0000-00000ef0c002', 'Photo', 'image', 0, true);

-- S1 is Farm A's draft for C1, S2 is Farm A's for C2 (submitted below), and
-- S3 is Farm B's draft for C1.
insert into public.evidence_submissions (id, farm_id, criteria_id) values
  ('00000000-0000-0000-0000-00000ef05001', '00000000-0000-0000-0000-00000ef00a01', '00000000-0000-0000-0000-00000ef0c001'),
  ('00000000-0000-0000-0000-00000ef05002', '00000000-0000-0000-0000-00000ef00a01', '00000000-0000-0000-0000-00000ef0c002'),
  ('00000000-0000-0000-0000-00000ef05003', '00000000-0000-0000-0000-00000ef00b01', '00000000-0000-0000-0000-00000ef0c001');

-- Files, stored as the upload function does with the server's key. S1's
-- second photo is the older of the two.
insert into storage.objects (bucket_id, name, created_at, metadata) values
  ('evidence', '00000000-0000-0000-0000-00000ef00a01/00000000-0000-0000-0000-00000ef05001/00000000-0000-0000-0000-00000ef0d011/00000000-0000-0000-0000-0000000eff01.jpg',
   '2026-11-01 10:00:00+00', '{"size": 1000}'),
  ('evidence', '00000000-0000-0000-0000-00000ef00a01/00000000-0000-0000-0000-00000ef05001/00000000-0000-0000-0000-00000ef0d011/00000000-0000-0000-0000-0000000eff02.jpg',
   '2026-11-01 09:00:00+00', '{"size": 2000}'),
  ('evidence', '00000000-0000-0000-0000-00000ef00a01/00000000-0000-0000-0000-00000ef05001/00000000-0000-0000-0000-00000ef0d012/00000000-0000-0000-0000-0000000eff03.pdf',
   '2026-11-01 08:00:00+00', '{"size": 3000}'),
  ('evidence', '00000000-0000-0000-0000-00000ef00a01/00000000-0000-0000-0000-00000ef05002/00000000-0000-0000-0000-00000ef0d021/00000000-0000-0000-0000-0000000eff04.jpg',
   '2026-11-01 07:00:00+00', '{"size": 4000}'),
  ('evidence', '00000000-0000-0000-0000-00000ef00b01/00000000-0000-0000-0000-00000ef05003/00000000-0000-0000-0000-00000ef0d011/00000000-0000-0000-0000-0000000eff05.jpg',
   '2026-11-01 06:00:00+00', '{"size": 5000}');
update public.evidence_submissions set status = 'submitted', submitted_at = now(), criteria_version = 1
where id = '00000000-0000-0000-0000-00000ef05002';

set local role authenticated;

-- Listing files.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000efa01", "role": "authenticated"}', true);
select results_eq(
  $$select evidence_field_id, upload_id, file_kind, file_path, size_bytes, created_at
    from public.evidence_files('00000000-0000-0000-0000-00000ef05001')$$,
  $$values
    ('00000000-0000-0000-0000-00000ef0d011'::uuid, '00000000-0000-0000-0000-0000000eff02'::uuid, 'jpeg',
     '00000000-0000-0000-0000-00000ef00a01/00000000-0000-0000-0000-00000ef05001/00000000-0000-0000-0000-00000ef0d011/00000000-0000-0000-0000-0000000eff02.jpg',
     2000::bigint, '2026-11-01 09:00:00+00'::timestamptz),
    ('00000000-0000-0000-0000-00000ef0d011'::uuid, '00000000-0000-0000-0000-0000000eff01'::uuid, 'jpeg',
     '00000000-0000-0000-0000-00000ef00a01/00000000-0000-0000-0000-00000ef05001/00000000-0000-0000-0000-00000ef0d011/00000000-0000-0000-0000-0000000eff01.jpg',
     1000::bigint, '2026-11-01 10:00:00+00'::timestamptz),
    ('00000000-0000-0000-0000-00000ef0d012'::uuid, '00000000-0000-0000-0000-0000000eff03'::uuid, 'pdf',
     '00000000-0000-0000-0000-00000ef00a01/00000000-0000-0000-0000-00000ef05001/00000000-0000-0000-0000-00000ef0d012/00000000-0000-0000-0000-0000000eff03.pdf',
     3000::bigint, '2026-11-01 08:00:00+00'::timestamptz)$$,
  'a farm lists its own draft''s files by field, oldest first, with each one''s kind and size');
select is(
  (select count(*) from public.evidence_files('00000000-0000-0000-0000-00000ef05002')),
  1::bigint, 'a farm lists the files of its own submitted submission');
select is_empty(
  $$select * from public.evidence_files('00000000-0000-0000-0000-00000ef05003')$$,
  'a farm lists none of another farm''s files');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000efe01", "role": "authenticated"}', true);
select is_empty(
  $$select * from public.evidence_files('00000000-0000-0000-0000-00000ef05001')$$,
  'a reviewer lists none of a draft''s files');
select results_eq(
  $$select upload_id from public.evidence_files('00000000-0000-0000-0000-00000ef05002')$$,
  $$values ('00000000-0000-0000-0000-0000000eff04'::uuid)$$,
  'a reviewer lists a submitted submission''s files');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000efd01", "role": "authenticated"}', true);
select is_empty(
  $$select * from public.evidence_files('00000000-0000-0000-0000-00000ef05001')$$,
  'an administrator lists none of a draft''s files');
select results_eq(
  $$select upload_id from public.evidence_files('00000000-0000-0000-0000-00000ef05002')$$,
  $$values ('00000000-0000-0000-0000-0000000eff04'::uuid)$$,
  'an administrator lists a submitted submission''s files');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000efc01", "role": "authenticated"}', true);
select is_empty(
  $$select * from public.evidence_files('00000000-0000-0000-0000-00000ef05002')$$,
  'a community member lists no evidence files');
reset role;
set local role anon;
select throws_ok(
  $$select * from public.evidence_files('00000000-0000-0000-0000-00000ef05002')$$,
  '42501', null, 'anonymous users cannot list evidence files');
reset role;

-- check_evidence_removal, as the owning farm.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000efa01", "role": "authenticated"}', true);
select results_eq(
  $$select file_path, present from public.check_evidence_removal(
      '00000000-0000-0000-0000-00000ef05001', '00000000-0000-0000-0000-00000ef0d011', '00000000-0000-0000-0000-0000000eff01')$$,
  $$values ('00000000-0000-0000-0000-00000ef00a01/00000000-0000-0000-0000-00000ef05001/00000000-0000-0000-0000-00000ef0d011/00000000-0000-0000-0000-0000000eff01.jpg', true)$$,
  'a farm can remove a photo from its own draft');
select results_eq(
  $$select file_path, present from public.check_evidence_removal(
      '00000000-0000-0000-0000-00000ef05001', '00000000-0000-0000-0000-00000ef0d012', '00000000-0000-0000-0000-0000000eff03')$$,
  $$values ('00000000-0000-0000-0000-00000ef00a01/00000000-0000-0000-0000-00000ef05001/00000000-0000-0000-0000-00000ef0d012/00000000-0000-0000-0000-0000000eff03.pdf', true)$$,
  'a file field''s files are PDFs');
select is(
  (select present from public.check_evidence_removal(
     '00000000-0000-0000-0000-00000ef05001', '00000000-0000-0000-0000-00000ef0d011', '00000000-0000-0000-0000-0000000effff')),
  false, 'a file that is not there is reported as not present');
select throws_ok(
  $$select public.check_evidence_removal('00000000-0000-0000-0000-00000ef05001', '00000000-0000-0000-0000-00000ef0d013',
      '00000000-0000-0000-0000-0000000eff01')$$,
  '22023', null, 'a text field has no files to remove');
select throws_ok(
  $$select public.check_evidence_removal('00000000-0000-0000-0000-00000ef05001', '00000000-0000-0000-0000-00000ef0d021',
      '00000000-0000-0000-0000-0000000eff04')$$,
  '22023', null, 'a field of another criterion has no files to remove');
select throws_ok(
  $$select public.check_evidence_removal('00000000-0000-0000-0000-00000ef05002', '00000000-0000-0000-0000-00000ef0d021',
      '00000000-0000-0000-0000-0000000eff04')$$,
  '55000', null, 'a file cannot be removed once the submission is submitted');
select is(
  (select present from public.check_evidence_removal(
     '00000000-0000-0000-0000-00000ef05002', '00000000-0000-0000-0000-00000ef0d021', '00000000-0000-0000-0000-0000000effff')),
  false, 'a retried removal of a file that is gone still succeeds after the farm submits');
select throws_ok(
  $$select public.check_evidence_removal('00000000-0000-0000-0000-00000ef05003', '00000000-0000-0000-0000-00000ef0d011',
      '00000000-0000-0000-0000-0000000eff05')$$,
  '42501', null, 'a farm cannot remove another farm''s files');
select throws_ok(
  $$select public.check_evidence_removal('00000000-0000-0000-0000-00000ef0ffff', '00000000-0000-0000-0000-00000ef0d011',
      '00000000-0000-0000-0000-0000000eff01')$$,
  '42501', null, 'a missing submission looks the same as another farm''s');

-- Nobody else removes files.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000efe01", "role": "authenticated"}', true);
select throws_ok(
  $$select public.check_evidence_removal('00000000-0000-0000-0000-00000ef05002', '00000000-0000-0000-0000-00000ef0d021',
      '00000000-0000-0000-0000-0000000eff04')$$,
  '42501', null, 'a reviewer cannot remove evidence files');
reset role;
set local role anon;
select throws_ok(
  $$select public.check_evidence_removal('00000000-0000-0000-0000-00000ef05001', '00000000-0000-0000-0000-00000ef0d011',
      '00000000-0000-0000-0000-0000000eff01')$$,
  '42501', null, 'anonymous users cannot call it');
reset role;

-- The app can't delete from the final bucket at all, even with Storage's own
-- guard on direct deletes lifted, as the Storage API lifts it.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000efa01", "role": "authenticated"}', true);
set local storage.allow_delete_query = 'true';
delete from storage.objects
where bucket_id = 'evidence'
  and name = '00000000-0000-0000-0000-00000ef00a01/00000000-0000-0000-0000-00000ef05001/00000000-0000-0000-0000-00000ef0d012/00000000-0000-0000-0000-0000000eff03.pdf';
reset role;
select is(
  (select count(*) from storage.objects
   where bucket_id = 'evidence'
     and name = '00000000-0000-0000-0000-00000ef00a01/00000000-0000-0000-0000-00000ef05001/00000000-0000-0000-0000-00000ef0d012/00000000-0000-0000-0000-0000000eff03.pdf'),
  1::bigint, 'a farm''s own delete in the final bucket removes nothing');

-- Removing files, as the upload function does through Storage with the
-- server's key.
select lives_ok(
  $$delete from storage.objects
    where bucket_id = 'evidence'
      and name = '00000000-0000-0000-0000-00000ef00a01/00000000-0000-0000-0000-00000ef05001/00000000-0000-0000-0000-00000ef0d011/00000000-0000-0000-0000-0000000eff01.jpg'$$,
  'a file is removed from a draft');
select throws_ok(
  $$delete from storage.objects
    where bucket_id = 'evidence'
      and name = '00000000-0000-0000-0000-00000ef00a01/00000000-0000-0000-0000-00000ef05002/00000000-0000-0000-0000-00000ef0d021/00000000-0000-0000-0000-0000000eff04.jpg'$$,
  '55000', null, 'a file cannot be removed from a submitted submission');
select throws_ok(
  $$update storage.objects
    set name = '00000000-0000-0000-0000-00000ef00a01/00000000-0000-0000-0000-00000ef05001/00000000-0000-0000-0000-00000ef0d011/00000000-0000-0000-0000-0000000eff04.jpg'
    where bucket_id = 'evidence'
      and name = '00000000-0000-0000-0000-00000ef00a01/00000000-0000-0000-0000-00000ef05002/00000000-0000-0000-0000-00000ef0d021/00000000-0000-0000-0000-0000000eff04.jpg'$$,
  '55000', null, 'a file cannot be moved out of a submitted submission');
select lives_ok(
  $$update storage.objects set metadata = '{"size": 4001}'
    where bucket_id = 'evidence'
      and name = '00000000-0000-0000-0000-00000ef00a01/00000000-0000-0000-0000-00000ef05002/00000000-0000-0000-0000-00000ef0d021/00000000-0000-0000-0000-0000000eff04.jpg'$$,
  'changing a submitted file''s details without moving it is not refused');

-- Removing the last file of a required field makes it unanswered again.
delete from storage.objects
where bucket_id = 'evidence'
  and name = '00000000-0000-0000-0000-00000ef00a01/00000000-0000-0000-0000-00000ef05001/00000000-0000-0000-0000-00000ef0d011/00000000-0000-0000-0000-0000000eff02.jpg';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000efa01", "role": "authenticated"}', true);
select is_empty(
  $$select * from public.evidence_files('00000000-0000-0000-0000-00000ef05001')
    where evidence_field_id = '00000000-0000-0000-0000-00000ef0d011'$$,
  'removed files are no longer listed');
select throws_ok(
  $$select public.submit_evidence('00000000-0000-0000-0000-00000ef05001')$$,
  '23514', null, 'a required photo field with its last file removed is unanswered');
reset role;

-- Once the reviewer asks for clarification, files can be removed again.
update public.evidence_submissions set status = 'needs_clarification'
where id = '00000000-0000-0000-0000-00000ef05002';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000efa01", "role": "authenticated"}', true);
select is(
  (select present from public.check_evidence_removal(
     '00000000-0000-0000-0000-00000ef05002', '00000000-0000-0000-0000-00000ef0d021', '00000000-0000-0000-0000-0000000eff04')),
  true, 'a farm can remove a file while its submission needs clarification');
reset role;
select lives_ok(
  $$delete from storage.objects
    where bucket_id = 'evidence'
      and name = '00000000-0000-0000-0000-00000ef00a01/00000000-0000-0000-0000-00000ef05002/00000000-0000-0000-0000-00000ef0d021/00000000-0000-0000-0000-0000000eff04.jpg'$$,
  'a file is removed from a submission that needs clarification');

-- A deleted farm's files can be cleared, since their submission is gone.
delete from public.farms where id = '00000000-0000-0000-0000-00000ef00b01';
select lives_ok(
  $$delete from storage.objects
    where bucket_id = 'evidence'
      and name = '00000000-0000-0000-0000-00000ef00b01/00000000-0000-0000-0000-00000ef05003/00000000-0000-0000-0000-00000ef0d011/00000000-0000-0000-0000-0000000eff05.jpg'$$,
  'a file whose submission was deleted with its farm can be removed');

-- Other buckets aren't checked, and the trigger function can't be called.
insert into storage.objects (bucket_id, name)
values ('evidence-staging', '00000000-0000-0000-0000-0000000efa01/00000000-0000-0000-0000-0000000eff06');
select lives_ok(
  $$delete from storage.objects
    where bucket_id = 'evidence-staging' and name = '00000000-0000-0000-0000-0000000efa01/00000000-0000-0000-0000-0000000eff06'$$,
  'files in other buckets are not checked');
select ok(
  not has_function_privilege('authenticated', 'public.protect_evidence_file()', 'execute'),
  'signed-in users cannot run the trigger function');

select * from finish();
rollback;
