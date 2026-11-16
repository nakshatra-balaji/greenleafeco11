-- Farm details for reviewers: reviewers and administrators get the name, city,
-- and state of the farm behind submissions past the draft stage, and nothing
-- else from farms; everyone else gets nothing (docs/security.md).
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

-- People: two farms, a reviewer, an administrator, and a community member.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000eafa1', 'fd-farm-a@example.com', '{"name": "Farm A", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000eafb1', 'fd-farm-b@example.com', '{"name": "Farm B", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000eae01', 'fd-reviewer@example.com', '{"name": "Reviewer", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000eaad1', 'fd-admin@example.com', '{"name": "Admin", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000eac01', 'fd-member@example.com', '{"name": "Member", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-0000000eae01';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000eaad1';
insert into public.farms (
  id, profile_id, farm_name, contact_person, contact_phone, contact_email,
  address_street, address_city, address_state, address_zip
) values
  ('00000000-0000-0000-0000-00000eaf0a01', '00000000-0000-0000-0000-0000000eafa1', 'Farm A',
   'Alex Grower', '555-0100', 'alex@example.com', '1 Orchard Lane', 'Salinas', 'California', '93901'),
  ('00000000-0000-0000-0000-00000eaf0b01', '00000000-0000-0000-0000-0000000eafb1', 'Farm B',
   'Bo Grower', '555-0101', 'bo@example.com', '2 Barn Road', 'Ames', 'Iowa', '50010');
update public.farms set approval_status = true;

insert into public.criteria (id, name, badge_type_id) values
  ('00000000-0000-0000-0000-00000eac0001', 'C1', 'b4d9e000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-00000eac0002', 'C2', 'b4d9e000-0000-0000-0000-000000000001');

-- S1 is Farm A's, submitted; S2 is Farm A's draft; S3 is Farm B's,
-- submitted; S4 is Farm B's, approved.
insert into public.evidence_submissions (id, farm_id, criteria_id, status, submitted_at, criteria_version) values
  ('00000000-0000-0000-0000-00000ea50001', '00000000-0000-0000-0000-00000eaf0a01', '00000000-0000-0000-0000-00000eac0001', 'submitted', now(), 1),
  ('00000000-0000-0000-0000-00000ea50002', '00000000-0000-0000-0000-00000eaf0a01', '00000000-0000-0000-0000-00000eac0002', 'draft', null, null),
  ('00000000-0000-0000-0000-00000ea50003', '00000000-0000-0000-0000-00000eaf0b01', '00000000-0000-0000-0000-00000eac0001', 'submitted', now(), 1),
  ('00000000-0000-0000-0000-00000ea50004', '00000000-0000-0000-0000-00000eaf0b01', '00000000-0000-0000-0000-00000eac0002', 'approved', now(), 1);

select ok(
  (select proargnames = array['p_submission_ids', 'evidence_submission_id', 'farm_name', 'address_city', 'address_state']
   from pg_proc where proname = 'submission_farm_details'),
  'the function returns only the farm''s name, city, and state');

set local role authenticated;

-- A reviewer.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000eae01", "role": "authenticated"}', true);
select results_eq(
  $$select evidence_submission_id, farm_name, address_city, address_state
    from public.submission_farm_details(array['00000000-0000-0000-0000-00000ea50001']::uuid[])$$,
  $$values ('00000000-0000-0000-0000-00000ea50001'::uuid, 'Farm A', 'Salinas', 'California')$$,
  'a reviewer gets the name, city, and state of a submission''s farm');
select set_eq(
  $$select evidence_submission_id from public.submission_farm_details(array[
      '00000000-0000-0000-0000-00000ea50001', '00000000-0000-0000-0000-00000ea50002',
      '00000000-0000-0000-0000-00000ea50003', '00000000-0000-0000-0000-00000ea50004']::uuid[])$$,
  $$values ('00000000-0000-0000-0000-00000ea50001'::uuid), ('00000000-0000-0000-0000-00000ea50003'::uuid),
           ('00000000-0000-0000-0000-00000ea50004'::uuid)$$,
  'a reviewer gets several submissions at once, including approved ones');
select is(
  (select count(*)::int from public.submission_farm_details(array['00000000-0000-0000-0000-00000ea50002']::uuid[])),
  0, 'a reviewer gets nothing for a draft');
select is(
  (select count(*)::int from public.farms
   where id in ('00000000-0000-0000-0000-00000eaf0a01', '00000000-0000-0000-0000-00000eaf0b01')),
  0, 'a reviewer still cannot read farms directly');

-- An administrator gets the same; nobody else gets anything.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000eaad1", "role": "authenticated"}', true);
select is(
  (select count(*)::int from public.submission_farm_details(array['00000000-0000-0000-0000-00000ea50001']::uuid[])),
  1, 'an administrator gets a submission''s farm details');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000eafa1", "role": "authenticated"}', true);
select is(
  (select count(*)::int from public.submission_farm_details(array['00000000-0000-0000-0000-00000ea50001']::uuid[])),
  0, 'a farm gets nothing, even for its own submission');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000eac01", "role": "authenticated"}', true);
select is(
  (select count(*)::int from public.submission_farm_details(array['00000000-0000-0000-0000-00000ea50001']::uuid[])),
  0, 'a community member gets nothing');

reset role;
set local role anon;
select throws_ok(
  $$select * from public.submission_farm_details(array['00000000-0000-0000-0000-00000ea50001']::uuid[])$$,
  '42501', null, 'anonymous users cannot call it');
reset role;

select * from finish();
rollback;
