-- Evidence uploads (docs/api.md §7.1 and §7.2): check_evidence_upload, which
-- the upload function calls as the farm, and the trigger that checks every
-- file stored in the final bucket and records its folder on the answer. Two
-- requests at the same moment can't be tested here, since pgTAP runs in a
-- single session; they're checked separately with two sessions.
begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

-- People: two farms, a reviewer, and a community member.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000ecfa1', 'up-farm-a@example.com', '{"name": "Farm A", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000ecfb1', 'up-farm-b@example.com', '{"name": "Farm B", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000ece01', 'up-reviewer@example.com', '{"name": "Reviewer", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000ecc01', 'up-member@example.com', '{"name": "Member", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-0000000ece01';
insert into public.farms (id, profile_id, farm_name) values
  ('00000000-0000-0000-0000-00000ecf0a01', '00000000-0000-0000-0000-0000000ecfa1', 'Farm A'),
  ('00000000-0000-0000-0000-00000ecf0b01', '00000000-0000-0000-0000-0000000ecfb1', 'Farm B');
update public.farms set approval_status = true;


-- Criteria: C1 has a photo, a PDF, and a text field; C2 a photo field; C3 a
-- PDF field.
insert into public.criteria (id, name, badge_type_id) values
  ('00000000-0000-0000-0000-00000ecc0001', 'C1', 'b4d9e000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-00000ecc0002', 'C2', 'b4d9e000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-00000ecc0003', 'C3', 'b4d9e000-0000-0000-0000-000000000001');
insert into public.evidence_fields (id, criteria_id, label, field_type, position) values
  ('00000000-0000-0000-0000-00000ecd0011', '00000000-0000-0000-0000-00000ecc0001', 'Photo', 'image', 0),
  ('00000000-0000-0000-0000-00000ecd0012', '00000000-0000-0000-0000-00000ecc0001', 'Report', 'file', 1),
  ('00000000-0000-0000-0000-00000ecd0013', '00000000-0000-0000-0000-00000ecc0001', 'Notes', 'text', 2),
  ('00000000-0000-0000-0000-00000ecd0021', '00000000-0000-0000-0000-00000ecc0002', 'Photo', 'image', 0),
  ('00000000-0000-0000-0000-00000ecd0031', '00000000-0000-0000-0000-00000ecc0003', 'Report', 'file', 0);

-- S1 is Farm A's draft for C1, with a caption on its report; S2 is Farm A's,
-- submitted; S3 is Farm B's draft; S4 is Farm A's and needs clarification.
insert into public.evidence_submissions (id, farm_id, criteria_id) values
  ('00000000-0000-0000-0000-00000ec50001', '00000000-0000-0000-0000-00000ecf0a01', '00000000-0000-0000-0000-00000ecc0001'),
  ('00000000-0000-0000-0000-00000ec50002', '00000000-0000-0000-0000-00000ecf0a01', '00000000-0000-0000-0000-00000ecc0002'),
  ('00000000-0000-0000-0000-00000ec50003', '00000000-0000-0000-0000-00000ecf0b01', '00000000-0000-0000-0000-00000ecc0001'),
  ('00000000-0000-0000-0000-00000ec50004', '00000000-0000-0000-0000-00000ecf0a01', '00000000-0000-0000-0000-00000ecc0003');
insert into public.evidence_submission_fields (evidence_submission_id, evidence_field_id, description) values
  ('00000000-0000-0000-0000-00000ec50001', '00000000-0000-0000-0000-00000ecd0012', 'Lab report');
update public.evidence_submissions set status = 'submitted', submitted_at = now(), criteria_version = 1
where id = '00000000-0000-0000-0000-00000ec50002';
update public.evidence_submissions set status = 'needs_clarification', submitted_at = now(), criteria_version = 1
where id = '00000000-0000-0000-0000-00000ec50004';

set local role authenticated;

-- check_evidence_upload, as the owning farm.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000ecfa1", "role": "authenticated"}', true);
select results_eq(
  $$select folder, file_kind, stored from public.check_evidence_upload(
      '00000000-0000-0000-0000-00000ec50001', '00000000-0000-0000-0000-00000ecd0011')$$,
  $$values ('00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50001/00000000-0000-0000-0000-00000ecd0011/', 'jpeg', false)$$,
  'a farm gets the folder for a photo field of its own draft, which takes JPEGs');
select is(
  (select file_kind from public.check_evidence_upload(
     '00000000-0000-0000-0000-00000ec50001', '00000000-0000-0000-0000-00000ecd0012')),
  'pdf', 'a file field takes PDFs');
select is(
  (select file_kind from public.check_evidence_upload(
     '00000000-0000-0000-0000-00000ec50004', '00000000-0000-0000-0000-00000ecd0031')),
  'pdf', 'a submission that needs clarification takes files');
select throws_ok(
  $$select public.check_evidence_upload('00000000-0000-0000-0000-00000ec50001', '00000000-0000-0000-0000-00000ecd0013')$$,
  '22023', null, 'a text field takes no files');
select throws_ok(
  $$select public.check_evidence_upload('00000000-0000-0000-0000-00000ec50001', '00000000-0000-0000-0000-00000ecd0021')$$,
  '22023', null, 'a field of another criterion takes no files');
select throws_ok(
  $$select public.check_evidence_upload('00000000-0000-0000-0000-00000ec50002', '00000000-0000-0000-0000-00000ecd0021')$$,
  '55000', null, 'a submitted submission takes no files');
select throws_ok(
  $$select public.check_evidence_upload('00000000-0000-0000-0000-00000ec50003', '00000000-0000-0000-0000-00000ecd0011')$$,
  '42501', null, 'a farm cannot upload to another farm''s submission');
select throws_ok(
  $$select public.check_evidence_upload('00000000-0000-0000-0000-00000ec5ffff', '00000000-0000-0000-0000-00000ecd0011')$$,
  '42501', null, 'a missing submission looks the same as another farm''s');

-- Nobody else uploads.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000ece01", "role": "authenticated"}', true);
select throws_ok(
  $$select public.check_evidence_upload('00000000-0000-0000-0000-00000ec50001', '00000000-0000-0000-0000-00000ecd0011')$$,
  '42501', null, 'a reviewer cannot upload evidence');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000ecc01", "role": "authenticated"}', true);
select throws_ok(
  $$select public.check_evidence_upload('00000000-0000-0000-0000-00000ec50001', '00000000-0000-0000-0000-00000ecd0011')$$,
  '42501', null, 'a community member cannot upload evidence');
reset role;
set local role anon;
select throws_ok(
  $$select public.check_evidence_upload('00000000-0000-0000-0000-00000ec50001', '00000000-0000-0000-0000-00000ecd0011')$$,
  '42501', null, 'anonymous users cannot call it');
reset role;

-- Storing files, as the upload function does with the server's key.
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('evidence',
    '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50001/00000000-0000-0000-0000-00000ecd0011/00000000-0000-0000-0000-0000000eca01.jpg')$$,
  'a JPEG is stored for a photo field of an open submission');
select is(
  (select path from public.evidence_submission_fields
   where evidence_submission_id = '00000000-0000-0000-0000-00000ec50001'
     and evidence_field_id = '00000000-0000-0000-0000-00000ecd0011'),
  '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50001/00000000-0000-0000-0000-00000ecd0011/',
  'storing the first file creates the answer with the field''s folder');
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('evidence',
    '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50001/00000000-0000-0000-0000-00000ecd0012/00000000-0000-0000-0000-0000000eca02.pdf')$$,
  'a PDF is stored for a file field');
select results_eq(
  $$select path, description from public.evidence_submission_fields
    where evidence_submission_id = '00000000-0000-0000-0000-00000ec50001'
      and evidence_field_id = '00000000-0000-0000-0000-00000ecd0012'$$,
  $$values ('00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50001/00000000-0000-0000-0000-00000ecd0012/', 'Lab report')$$,
  'storing a file sets the folder on an existing answer and keeps its caption');
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('evidence',
    '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50004/00000000-0000-0000-0000-00000ecd0031/00000000-0000-0000-0000-0000000eca03.pdf')$$,
  'a submission that needs clarification accepts files');

-- Badly named or misfiled files.
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('evidence',
    '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50001/00000000-0000-0000-0000-00000ecd0011/photo.jpg')$$,
  '22023', null, 'a file must be named after its upload');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('evidence',
    '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50001/00000000-0000-0000-0000-00000ecd0011/00000000-0000-0000-0000-0000000eca04.png')$$,
  '22023', null, 'only .jpg and .pdf files are stored');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('evidence',
    '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50001/00000000-0000-0000-0000-00000ecd0011/extra/00000000-0000-0000-0000-0000000eca04.jpg')$$,
  '22023', null, 'a file must sit directly in its field''s folder');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('evidence',
    '00000000-0000-0000-0000-00000ecf0b01/00000000-0000-0000-0000-00000ec50001/00000000-0000-0000-0000-00000ecd0011/00000000-0000-0000-0000-0000000eca04.jpg')$$,
  '23503', null, 'a file cannot be filed under another farm''s folder');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('evidence',
    '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec5ffff/00000000-0000-0000-0000-00000ecd0011/00000000-0000-0000-0000-0000000eca04.jpg')$$,
  '23503', null, 'a file must belong to a submission');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('evidence',
    '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50001/00000000-0000-0000-0000-00000ecd0021/00000000-0000-0000-0000-0000000eca04.jpg')$$,
  '23503', null, 'a file must belong to a field of the submission''s criterion');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('evidence',
    '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50001/00000000-0000-0000-0000-00000ecd0011/00000000-0000-0000-0000-0000000eca04.pdf')$$,
  '23514', null, 'a photo field takes no PDFs');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('evidence',
    '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50001/00000000-0000-0000-0000-00000ecd0012/00000000-0000-0000-0000-0000000eca04.jpg')$$,
  '23514', null, 'a file field takes no JPEGs');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('evidence',
    '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50002/00000000-0000-0000-0000-00000ecd0021/00000000-0000-0000-0000-0000000eca04.jpg')$$,
  '55000', null, 'a submitted submission accepts no files');

-- At most 5 files per field.
insert into storage.objects (bucket_id, name) values
  ('evidence', '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50001/00000000-0000-0000-0000-00000ecd0011/00000000-0000-0000-0000-0000000eca11.jpg'),
  ('evidence', '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50001/00000000-0000-0000-0000-00000ecd0011/00000000-0000-0000-0000-0000000eca12.jpg'),
  ('evidence', '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50001/00000000-0000-0000-0000-00000ecd0011/00000000-0000-0000-0000-0000000eca13.jpg'),
  ('evidence', '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50001/00000000-0000-0000-0000-00000ecd0011/00000000-0000-0000-0000-0000000eca14.jpg');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('evidence',
    '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50001/00000000-0000-0000-0000-00000ecd0011/00000000-0000-0000-0000-0000000eca15.jpg')$$,
  '54000', null, 'a sixth file is refused');
select lives_ok(
  $$update storage.objects set name = name
    where bucket_id = 'evidence'
      and name = '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50001/00000000-0000-0000-0000-00000ecd0011/00000000-0000-0000-0000-0000000eca01.jpg'$$,
  'a file already in a full field does not count against itself');
select throws_ok(
  $$update storage.objects
    set name = '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50002/00000000-0000-0000-0000-00000ecd0021/00000000-0000-0000-0000-0000000eca01.jpg'
    where bucket_id = 'evidence'
      and name = '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50001/00000000-0000-0000-0000-00000ecd0011/00000000-0000-0000-0000-0000000eca01.jpg'$$,
  '55000', null, 'a file cannot be moved into a submitted submission');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000ecfa1", "role": "authenticated"}', true);
select throws_ok(
  $$select public.check_evidence_upload('00000000-0000-0000-0000-00000ec50001', '00000000-0000-0000-0000-00000ecd0011')$$,
  '54000', null, 'a field with 5 files takes no more uploads');
select is(
  (select stored from public.check_evidence_upload(
     '00000000-0000-0000-0000-00000ec50001', '00000000-0000-0000-0000-00000ecd0011',
     '00000000-0000-0000-0000-0000000eca01')),
  true, 'an upload that is already stored is reported as stored, even in a full field');

-- Once submitted, a retried upload still reports as stored, and new ones are
-- refused.
reset role;
update public.evidence_submissions set status = 'submitted', submitted_at = now(), criteria_version = 1
where id = '00000000-0000-0000-0000-00000ec50001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000ecfa1", "role": "authenticated"}', true);
select is(
  (select stored from public.check_evidence_upload(
     '00000000-0000-0000-0000-00000ec50001', '00000000-0000-0000-0000-00000ecd0012',
     '00000000-0000-0000-0000-0000000eca02')),
  true, 'a retried upload is still reported as stored after the farm submits');
select throws_ok(
  $$select public.check_evidence_upload('00000000-0000-0000-0000-00000ec50001', '00000000-0000-0000-0000-00000ecd0012',
      '00000000-0000-0000-0000-0000000eca05')$$,
  '55000', null, 'a new upload is refused after the farm submits');

-- The app's own writes are refused by the bucket's access rules, without the
-- trigger revealing the state of the submission.
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('evidence',
    '00000000-0000-0000-0000-00000ecf0a01/00000000-0000-0000-0000-00000ec50002/00000000-0000-0000-0000-00000ecd0021/00000000-0000-0000-0000-0000000eca06.jpg')$$,
  '42501', null, 'a farm''s own write to the final bucket is refused as forbidden, whatever the submission''s state');
reset role;

-- Other buckets aren't checked, and the trigger function can't be called.
select lives_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('evidence-staging', '00000000-0000-0000-0000-0000000ecfa1/00000000-0000-0000-0000-0000000eca07')$$,
  'files in other buckets are not checked');
select ok(
  not has_function_privilege('authenticated', 'public.accept_evidence_file()', 'execute'),
  'signed-in users cannot run the trigger function');

select * from finish();
rollback;
