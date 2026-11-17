-- Badge types, badges, and badge submissions: the six badge types, the
-- required badge type on criteria, the checks on each table, cascades when a
-- farm is deleted, and who can read what (docs/data-model.md, badges plan
-- step 1.1). Issuing badges is tested with the review functions (step 1.2).
begin;
create extension if not exists pgtap with schema extensions;
select plan(34);

-- People: two farms, a reviewer, an administrator, and a community member.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000bda01', 'bt-farm-a@example.com', '{"name": "Farm A", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000bdb01', 'bt-farm-b@example.com', '{"name": "Farm B", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000bde01', 'bt-reviewer@example.com', '{"name": "Reviewer", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000bdad1', 'bt-admin@example.com', '{"name": "Admin", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000bdc01', 'bt-member@example.com', '{"name": "Member", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-0000000bde01';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000bdad1';
insert into public.farms (id, profile_id, farm_name) values
  ('00000000-0000-0000-0000-00000bdf0a01', '00000000-0000-0000-0000-0000000bda01', 'Farm A'),
  ('00000000-0000-0000-0000-00000bdf0b01', '00000000-0000-0000-0000-0000000bdb01', 'Farm B');
update public.farms set approval_status = true;


-- The six badge types
select results_eq(
  $$select name || ' / ' || icon || ' / ' || duration_months || ' / ' || active
    from public.badge_types where id::text like 'b4d9e000-%' order by position$$,
  array['Soil Health / soil / 12 / true', 'Cover Cropping / cover / 12 / true', 'No-Till / leaf / 12 / true',
        'Water Care / water / 12 / true', 'Biodiversity / flower / 12 / true', 'Community / community / 12 / true'],
  'the six badge types exist in order, each active for 12 months with its icon'
);
select throws_ok(
  $$insert into public.badge_types (name, icon, position) values ('  ', 'soil', 90)$$,
  '23514', null, 'a badge type''s name cannot be blank'
);
select throws_ok(
  $$insert into public.badge_types (name, icon, position) values ('Compost', 'compost', 90)$$,
  '23514', null, 'a badge type''s icon must be one of the practice icons'
);
select throws_ok(
  $$insert into public.badge_types (name, icon, position, duration_months) values ('Compost', 'soil', 90, 0)$$,
  '23514', null, 'a badge type lasts at least a month'
);
select throws_ok(
  $$insert into public.badge_types (name, icon, position) values ('Soil Health', 'soil', 90)$$,
  '23505', null, 'badge type names are unique'
);
select throws_ok(
  $$insert into public.badge_types (name, icon, position) values ('Compost', 'soil', 1)$$,
  '23505', null, 'each badge type has its own position'
);

-- Criteria belong to exactly one badge type
select throws_ok(
  $$insert into public.criteria (name) values ('No type')$$,
  '23502', null, 'a criterion needs a badge type'
);
insert into public.criteria (id, name, badge_type_id) values
  ('00000000-0000-0000-0000-00000bdc0001', 'C1', 'b4d9e000-0000-0000-0000-000000000001');
select throws_ok(
  $$delete from public.badge_types where id = 'b4d9e000-0000-0000-0000-000000000001'$$,
  '23503', null, 'a badge type with criteria can''t be deleted'
);

-- An approved submission of Farm A's, for a badge to cite.
insert into public.evidence_submissions (id, farm_id, criteria_id) values
  ('00000000-0000-0000-0000-00000bd50001', '00000000-0000-0000-0000-00000bdf0a01', '00000000-0000-0000-0000-00000bdc0001');
update public.evidence_submissions set status = 'approved', submitted_at = now(), criteria_version = 1
where id = '00000000-0000-0000-0000-00000bd50001';
-- Its approval, by the reviewer (iteration plan 4B: a badge's link records it).
insert into public.review_decisions (evidence_submission_id, reviewer_id, decision, reason, submitted_at) values
  ('00000000-0000-0000-0000-00000bd50001', '00000000-0000-0000-0000-0000000bde01', 'approved', 'Meets the rubric.', now());
-- And one the farm hasn't had approved.
insert into public.evidence_submissions (id, farm_id, criteria_id) values
  ('00000000-0000-0000-0000-00000bd50002', '00000000-0000-0000-0000-00000bdf0a01', '00000000-0000-0000-0000-00000bdc0001');

-- A badge type nobody can earn any more, for the read checks.
insert into public.badge_types (id, name, icon, position, active) values
  ('00000000-0000-0000-0000-00000bd70001', 'Retired type', 'soil', 99, false);

-- Badges
select lives_ok(
  $$insert into public.badges (id, farm_id, badge_type_id, granted_at, expires_at) values
    ('00000000-0000-0000-0000-00000bdb0001', '00000000-0000-0000-0000-00000bdf0a01', 'b4d9e000-0000-0000-0000-000000000001',
     '2026-01-01', '2027-01-01')$$,
  'a farm can hold a valid badge'
);
select throws_ok(
  $$insert into public.badges (farm_id, badge_type_id, granted_at, expires_at) values
    ('00000000-0000-0000-0000-00000bdf0b01', 'b4d9e000-0000-0000-0000-000000000001', '2026-01-01', '2026-01-01')$$,
  '23514', null, 'a badge expires after it''s issued'
);
select throws_ok(
  $$insert into public.badges (farm_id, badge_type_id, granted_at, expires_at, status, revoked_at) values
    ('00000000-0000-0000-0000-00000bdf0b01', 'b4d9e000-0000-0000-0000-000000000001', '2026-01-01', '2027-01-01', 'revoked', now())$$,
  '23514', null, 'a revoked badge needs a reason'
);
select throws_ok(
  $$insert into public.badges (farm_id, badge_type_id, granted_at, expires_at, revoked_at, revoked_reason) values
    ('00000000-0000-0000-0000-00000bdf0b01', 'b4d9e000-0000-0000-0000-000000000001', '2026-01-01', '2027-01-01', now(), 'Why')$$,
  '23514', null, 'a valid badge has no revocation'
);
select throws_ok(
  $$insert into public.badges (farm_id, badge_type_id, granted_at, expires_at) values
    ('00000000-0000-0000-0000-00000bdf0a01', 'b4d9e000-0000-0000-0000-000000000001', '2026-06-01', '2027-06-01')$$,
  '23P01', null, 'a farm can''t hold two valid badges of one type at the same time'
);
select lives_ok(
  $$insert into public.badges (id, farm_id, badge_type_id, granted_at, expires_at) values
    ('00000000-0000-0000-0000-00000bdb0002', '00000000-0000-0000-0000-00000bdf0a01', 'b4d9e000-0000-0000-0000-000000000001',
     '2027-01-01', '2028-01-01')$$,
  'a new badge of the same type can start when the last one expires'
);
select lives_ok(
  $$insert into public.badges (id, farm_id, badge_type_id, granted_at, expires_at, status, revoked_at, revoked_reason) values
    ('00000000-0000-0000-0000-00000bdb0003', '00000000-0000-0000-0000-00000bdf0a01', 'b4d9e000-0000-0000-0000-000000000001',
     '2026-03-01', '2027-03-01', 'revoked', '2026-04-01', 'Evidence was not the farm''s own')$$,
  'a revoked badge doesn''t count toward the one valid badge'
);
select lives_ok(
  $$insert into public.badges (id, farm_id, badge_type_id, granted_at, expires_at) values
    ('00000000-0000-0000-0000-00000bdb0004', '00000000-0000-0000-0000-00000bdf0a01', 'b4d9e000-0000-0000-0000-000000000002',
     '2026-01-01', '2027-01-01')$$,
  'a farm can hold valid badges of different types at once'
);
select lives_ok(
  $$insert into public.badge_submissions (badge_id, evidence_submission_id) values
    ('00000000-0000-0000-0000-00000bdb0001', '00000000-0000-0000-0000-00000bd50001')$$,
  'a badge records the submission it was issued from'
);
select is(
  (select approved_by from public.badge_submissions where badge_id = '00000000-0000-0000-0000-00000bdb0001'),
  '00000000-0000-0000-0000-0000000bde01'::uuid, 'with the reviewer who approved it, taken from the review'
);
select throws_ok(
  $$insert into public.badge_submissions (badge_id, evidence_submission_id) values
    ('00000000-0000-0000-0000-00000bdb0004', '00000000-0000-0000-0000-00000bd50002')$$,
  '23514', null, 'a badge can''t be linked to a submission no reviewer approved'
);
insert into public.badges (id, farm_id, badge_type_id, granted_at, expires_at) values
  ('00000000-0000-0000-0000-00000bdb0005', '00000000-0000-0000-0000-00000bdf0b01', 'b4d9e000-0000-0000-0000-000000000001',
   '2026-01-01', '2027-01-01');

set local role authenticated;

-- A farm reads only its own badges and their links, and writes nothing.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000bda01", "role": "authenticated"}', true);
select set_eq(
  $$select id from public.badges$$,
  array['00000000-0000-0000-0000-00000bdb0001', '00000000-0000-0000-0000-00000bdb0002',
        '00000000-0000-0000-0000-00000bdb0003', '00000000-0000-0000-0000-00000bdb0004']::uuid[],
  'a farm reads its own badges, revoked ones included, and no other farm''s'
);
select is(
  (select count(*)::int from public.badge_submissions),
  1, 'a farm reads its own badges'' links'
);
select throws_ok(
  $$select approved_by from public.badge_submissions$$,
  '42501', null, 'but not the reviewer''s ID, as with review decisions'
);
select throws_ok(
  $$insert into public.badges (farm_id, badge_type_id, expires_at) values
    ('00000000-0000-0000-0000-00000bdf0a01', 'b4d9e000-0000-0000-0000-000000000003', now() + interval '1 year')$$,
  '42501', null, 'a farm can''t give itself a badge'
);
select throws_ok(
  $$update public.badges set expires_at = '2030-01-01' where id = '00000000-0000-0000-0000-00000bdb0001'$$,
  '42501', null, 'a farm can''t change its badges'
);

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000bdb01", "role": "authenticated"}', true);
select is(
  (select count(*)::int from public.badge_submissions),
  0, 'a farm can''t read another farm''s badge links'
);

-- Reviewers and community members read no badges directly; signed-in users
-- read only active badge types.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000bde01", "role": "authenticated"}', true);
select is(
  (select count(*)::int from public.badges),
  0, 'a reviewer reads no badges directly'
);
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000bdc01", "role": "authenticated"}', true);
select is(
  (select count(*)::int from public.badges),
  0, 'a community member reads no badges directly'
);
select set_eq(
  $$select id from public.badge_types
    where id::text like 'b4d9e000-%' or id = '00000000-0000-0000-0000-00000bd70001'$$,
  array['b4d9e000-0000-0000-0000-000000000001', 'b4d9e000-0000-0000-0000-000000000002', 'b4d9e000-0000-0000-0000-000000000003',
        'b4d9e000-0000-0000-0000-000000000004', 'b4d9e000-0000-0000-0000-000000000005', 'b4d9e000-0000-0000-0000-000000000006']::uuid[],
  'signed-in users read the active badge types, not inactive ones'
);

-- Administrators read everything and write nothing.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000bdad1", "role": "authenticated"}', true);
select is(
  (select count(*)::int from public.badges
   where farm_id in ('00000000-0000-0000-0000-00000bdf0a01', '00000000-0000-0000-0000-00000bdf0b01')),
  5, 'an administrator reads every farm''s badges'
);
select is(
  (select count(*)::int from public.badge_types where id = '00000000-0000-0000-0000-00000bd70001'),
  1, 'an administrator reads inactive badge types too'
);
select throws_ok(
  $$insert into public.badge_types (name, icon, position) values ('Admin-made', 'soil', 91)$$,
  '42501', null, 'administrators can''t add badge types from the app yet'
);

-- Signed-out users read nothing directly.
reset role;
set local role anon;
select throws_ok(
  $$select count(*) from public.badge_types$$,
  '42501', null, 'signed-out users can''t read badge types directly'
);
select throws_ok(
  $$select count(*) from public.badges$$,
  '42501', null, 'signed-out users can''t read badges directly'
);
reset role;

-- Deleting a farm deletes its badges and their links.
delete from public.farms where id = '00000000-0000-0000-0000-00000bdf0a01';
select ok(
  not exists (select 1 from public.badges where farm_id = '00000000-0000-0000-0000-00000bdf0a01')
  and not exists (select 1 from public.badge_submissions where badge_id = '00000000-0000-0000-0000-00000bdb0001')
  and exists (select 1 from public.badges where id = '00000000-0000-0000-0000-00000bdb0005'),
  'deleting a farm deletes its badges and their links, and no one else''s'
);

select * from finish();
rollback;
