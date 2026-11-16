-- Evidence cleanup (docs/api.md §7.2; data-model.md, File storage): the
-- hourly schedule, the two listings the evidence-cleanup function deletes
-- from, and the request the schedule sends. The function itself, and
-- Storage deleting the files, are checked separately against the local
-- stack.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

-- Three farms, each with a submission and a file in it. Farm C's is for C2,
-- so it can later move to Farm A, whose open C1 submission stays.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000eaa01', 'cleanup-farm-a@example.com', '{"name": "Farm A", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000eab01', 'cleanup-farm-b@example.com', '{"name": "Farm B", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000eac01', 'cleanup-farm-c@example.com', '{"name": "Farm C", "role": "farm", "consent_version": "v1"}');
insert into public.farms (id, profile_id, farm_name) values
  ('00000000-0000-0000-0000-00000ea00a01', '00000000-0000-0000-0000-0000000eaa01', 'Farm A'),
  ('00000000-0000-0000-0000-00000ea00b01', '00000000-0000-0000-0000-0000000eab01', 'Farm B'),
  ('00000000-0000-0000-0000-00000ea00c01', '00000000-0000-0000-0000-0000000eac01', 'Farm C');
update public.farms set approval_status = true;

insert into public.criteria (id, name, badge_type_id) values
  ('00000000-0000-0000-0000-00000ea0c001', 'C1', 'b4d9e000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-00000ea0c002', 'C2', 'b4d9e000-0000-0000-0000-000000000001');
insert into public.evidence_fields (id, criteria_id, label, field_type, position) values
  ('00000000-0000-0000-0000-00000ea0d011', '00000000-0000-0000-0000-00000ea0c001', 'Photo', 'image', 0),
  ('00000000-0000-0000-0000-00000ea0d021', '00000000-0000-0000-0000-00000ea0c002', 'Photo', 'image', 0);
insert into public.evidence_submissions (id, farm_id, criteria_id) values
  ('00000000-0000-0000-0000-00000ea05001', '00000000-0000-0000-0000-00000ea00a01', '00000000-0000-0000-0000-00000ea0c001'),
  ('00000000-0000-0000-0000-00000ea05002', '00000000-0000-0000-0000-00000ea00b01', '00000000-0000-0000-0000-00000ea0c001'),
  ('00000000-0000-0000-0000-00000ea05003', '00000000-0000-0000-0000-00000ea00c01', '00000000-0000-0000-0000-00000ea0c002');
insert into storage.objects (bucket_id, name, created_at) values
  ('evidence', '00000000-0000-0000-0000-00000ea00a01/00000000-0000-0000-0000-00000ea05001/00000000-0000-0000-0000-00000ea0d011/00000000-0000-0000-0000-0000000ea0f1.jpg',
   '2026-11-01 08:00:00+00'),
  ('evidence', '00000000-0000-0000-0000-00000ea00b01/00000000-0000-0000-0000-00000ea05002/00000000-0000-0000-0000-00000ea0d011/00000000-0000-0000-0000-0000000ea0f2.jpg',
   '2026-11-01 09:00:00+00'),
  ('evidence', '00000000-0000-0000-0000-00000ea00c01/00000000-0000-0000-0000-00000ea05003/00000000-0000-0000-0000-00000ea0d021/00000000-0000-0000-0000-0000000ea0f3.jpg',
   '2026-11-01 07:00:00+00');

-- Farm B is deleted, taking its submission; Farm C's submission is moved to
-- Farm A, so its file is no longer filed under its submission's farm.
delete from public.farms where id = '00000000-0000-0000-0000-00000ea00b01';
update public.evidence_submissions set farm_id = '00000000-0000-0000-0000-00000ea00a01'
where id = '00000000-0000-0000-0000-00000ea05003';

-- Staging uploads: two from more than a day ago, one from just under a day
-- ago, and one from an hour ago.
insert into storage.objects (bucket_id, name, created_at) values
  ('evidence-staging', '00000000-0000-0000-0000-0000000eaa01/00000000-0000-0000-0000-0000000ea0e1', now() - interval '25 hours'),
  ('evidence-staging', '00000000-0000-0000-0000-0000000eaa01/00000000-0000-0000-0000-0000000ea0e2', now() - interval '3 days'),
  ('evidence-staging', '00000000-0000-0000-0000-0000000eaa01/00000000-0000-0000-0000-0000000ea0e3', now() - interval '23 hours'),
  ('evidence-staging', '00000000-0000-0000-0000-0000000eac01/00000000-0000-0000-0000-0000000ea0e4', now() - interval '1 hour');

-- The schedule.
select ok(
  exists (select 1 from pg_extension where extname = 'pg_cron')
    and exists (select 1 from pg_extension where extname = 'pg_net'),
  'the scheduler and its HTTP requests are enabled');
select results_eq(
  $$select schedule, command, active from cron.job where jobname = 'evidence-cleanup'$$,
  $$values ('17 * * * *'::text, 'select public.request_evidence_cleanup()'::text, true)$$,
  'cleanup is requested every hour');

-- What the function deletes, as it asks with the server's key. Other rows in
-- the local database are left out of the comparisons.
set local role service_role;
select results_eq(
  $$select file_path from public.expired_staging_uploads()
    where file_path like '00000000-0000-0000-0000-0000000ea%'$$,
  $$values
    ('00000000-0000-0000-0000-0000000eaa01/00000000-0000-0000-0000-0000000ea0e2'::text),
    ('00000000-0000-0000-0000-0000000eaa01/00000000-0000-0000-0000-0000000ea0e1'::text)$$,
  'staging uploads more than 24 hours old are listed, oldest first, and newer ones are not');
select is(
  (select count(*) from public.expired_staging_uploads(1)), 1::bigint,
  'the staging listing takes a batch size');
select ok(
  (select count(*) from public.expired_staging_uploads(100000)) <= 500,
  'a batch holds at most 500 files, as many as Storage deletes at once');
select results_eq(
  $$select file_path from public.orphaned_evidence_files()
    where file_path like '00000000-0000-0000-0000-00000ea00%'$$,
  $$values
    ('00000000-0000-0000-0000-00000ea00c01/00000000-0000-0000-0000-00000ea05003/00000000-0000-0000-0000-00000ea0d021/00000000-0000-0000-0000-0000000ea0f3.jpg'::text),
    ('00000000-0000-0000-0000-00000ea00b01/00000000-0000-0000-0000-00000ea05002/00000000-0000-0000-0000-00000ea0d011/00000000-0000-0000-0000-0000000ea0f2.jpg'::text)$$,
  'final-bucket files of a deleted farm, or not under their submission''s farm, are listed, oldest first');
select ok(
  not exists (
    select 1 from public.orphaned_evidence_files()
    where file_path like '00000000-0000-0000-0000-00000ea00a01/00000000-0000-0000-0000-00000ea05001/%'),
  'a file of an existing submission is never listed');
select is(
  (select count(*) from public.orphaned_evidence_files(1)), 1::bigint,
  'the final-bucket listing takes a batch size');
reset role;

-- Only the server can list them.
select ok(
  not has_function_privilege('authenticated', 'public.expired_staging_uploads(integer)', 'execute')
    and not has_function_privilege('anon', 'public.expired_staging_uploads(integer)', 'execute'),
  'app users cannot list staging uploads');
select ok(
  not has_function_privilege('authenticated', 'public.orphaned_evidence_files(integer)', 'execute')
    and not has_function_privilege('anon', 'public.orphaned_evidence_files(integer)', 'execute'),
  'app users cannot list final-bucket files');
select ok(
  has_function_privilege('service_role', 'public.expired_staging_uploads(integer)', 'execute')
    and has_function_privilege('service_role', 'public.orphaned_evidence_files(integer)', 'execute'),
  'the server can list both');

-- The request the schedule sends. Any secrets already in this database are
-- set aside for the test, which rolls back.
delete from vault.secrets where name in ('project_url', 'service_role_key');
select is(public.request_evidence_cleanup(), null, 'without its secrets in Vault, the schedule sends nothing');
select vault.create_secret('http://example.test/', 'project_url');
select is(public.request_evidence_cleanup(), null, 'it sends nothing with only the address');
select vault.create_secret('test-service-key', 'service_role_key');
select isnt(public.request_evidence_cleanup(), null, 'with both secrets, it sends a request');
select results_eq(
  $$select method::text, url, headers ->> 'Authorization' from net.http_request_queue
    where url like 'http://example.test/%'$$,
  $$values ('POST', 'http://example.test/functions/v1/evidence-cleanup', 'Bearer test-service-key')$$,
  'the request goes to the cleanup function with the server''s key');
select ok(
  not has_function_privilege('authenticated', 'public.request_evidence_cleanup()', 'execute')
    and not has_function_privilege('anon', 'public.request_evidence_cleanup()', 'execute')
    and not has_function_privilege('service_role', 'public.request_evidence_cleanup()', 'execute'),
  'nobody outside the database can send it');

select * from finish();
rollback;
