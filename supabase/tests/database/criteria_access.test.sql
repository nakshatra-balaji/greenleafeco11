-- Criteria and evidence fields: farms, reviewers, and administrators read
-- active criteria and their fields; administrators also read inactive ones;
-- nobody else reads them, and nobody writes them from the app
-- (docs/data-model.md, criteria and evidence_fields).
-- Counts are limited to this file's criteria, so seeded criteria don't matter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

-- Schema
select has_table('public', 'criteria', 'criteria exists');
select has_table('public', 'evidence_fields', 'evidence_fields exists');
select enum_has_labels('public', 'evidence_field_type', array['image', 'file', 'date', 'text'],
  'evidence_field_type has the four field types');
select col_not_null('public', 'criteria', 'badge_type_id', 'every criterion has a badge type (badge_tables replaced the placeholder enum)');

-- People: a farm, a reviewer, an administrator, and a community member.
-- Reviewers and administrators are set directly, as invitations would.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000c1f1', 'crit-farm@example.com',
   '{"name": "Farm", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-00000000c1e1', 'crit-reviewer@example.com',
   '{"name": "Reviewer", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-00000000c1a1', 'crit-admin@example.com',
   '{"name": "Admin", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-00000000c1c1', 'crit-member@example.com',
   '{"name": "Member", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-00000000c1e1';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000c1a1';

-- One active criterion with two fields, and one retired criterion with one.
insert into public.criteria (id, name, description, rubric, badge_type_id) values
  ('00000000-0000-0000-0000-0000000c0001', 'Active criterion', 'For farms', 'For reviewers', 'b4d9e000-0000-0000-0000-000000000001');
insert into public.criteria (id, name, active, badge_type_id) values
  ('00000000-0000-0000-0000-0000000c0002', 'Retired criterion', false, 'b4d9e000-0000-0000-0000-000000000001');
insert into public.evidence_fields (criteria_id, label, field_type, required, position) values
  ('00000000-0000-0000-0000-0000000c0001', 'Photo', 'image', true, 0),
  ('00000000-0000-0000-0000-0000000c0001', 'Notes', 'text', false, 1),
  ('00000000-0000-0000-0000-0000000c0002', 'Report', 'file', true, 0);

-- Constraints
select ok((select active and version = 1 from public.criteria where id = '00000000-0000-0000-0000-0000000c0001'),
  'criteria start active at version 1');
select throws_ok($$insert into public.criteria (name, badge_type_id) values ('  ', 'b4d9e000-0000-0000-0000-000000000001')$$, '23514', null,
  'a criterion name cannot be blank');
select throws_ok($$insert into public.criteria (name, version, badge_type_id) values ('X', 0, 'b4d9e000-0000-0000-0000-000000000001')$$, '23514', null,
  'a version starts at 1');
select throws_ok(
  $$insert into public.evidence_fields (criteria_id, label, field_type, position)
    values ('00000000-0000-0000-0000-0000000c0001', ' ', 'text', 5)$$,
  '23514', null, 'a field label cannot be blank');
select throws_ok(
  $$insert into public.evidence_fields (criteria_id, label, field_type, position)
    values ('00000000-0000-0000-0000-0000000c0001', 'Duplicate', 'text', 0)$$,
  '23505', null, 'two fields of a criterion cannot share a position');
select throws_ok(
  $$insert into public.evidence_fields (criteria_id, label, field_type, position)
    values ('00000000-0000-0000-0000-0000000c0001', 'Video', 'video', 5)$$,
  '22P02', null, 'only the four field types are allowed');
select throws_ok(
  $$delete from public.criteria where id = '00000000-0000-0000-0000-0000000c0001'$$,
  '23503', null, 'a criterion with fields cannot be deleted');

-- Each role's view
set local role authenticated;

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000c1f1", "role": "authenticated"}', true);
select is((select count(*)::int from public.criteria where id::text like '00000000-0000-0000-0000-0000000c000%'), 1,
  'a farm sees only the active criterion');
select is((select rubric from public.criteria where id = '00000000-0000-0000-0000-0000000c0001'), 'For reviewers',
  'a farm can read the rubric it will be reviewed against');
select is((select count(*)::int from public.evidence_fields where criteria_id::text like '00000000-0000-0000-0000-0000000c000%'), 2,
  'a farm sees only the active criterion''s fields');
select throws_ok($$insert into public.criteria (name) values ('Farm-made')$$, '42501', null,
  'a farm cannot add criteria');
select throws_ok($$update public.criteria set active = false$$, '42501', null,
  'a farm cannot retire criteria');
select throws_ok($$delete from public.evidence_fields$$, '42501', null,
  'a farm cannot delete fields');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000c1e1", "role": "authenticated"}', true);
select is((select count(*)::int from public.criteria where id::text like '00000000-0000-0000-0000-0000000c000%'), 1,
  'a reviewer sees only the active criterion');
select is((select count(*)::int from public.evidence_fields where criteria_id::text like '00000000-0000-0000-0000-0000000c000%'), 2,
  'a reviewer sees only the active criterion''s fields');
select throws_ok(
  $$update public.evidence_fields set required = false$$, '42501', null,
  'a reviewer cannot change fields');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000c1a1", "role": "authenticated"}', true);
select is((select count(*)::int from public.criteria where id::text like '00000000-0000-0000-0000-0000000c000%'), 2,
  'an administrator also sees retired criteria');
select is((select count(*)::int from public.evidence_fields where criteria_id::text like '00000000-0000-0000-0000-0000000c000%'), 3,
  'an administrator sees retired criteria''s fields');
select throws_ok($$insert into public.criteria (name) values ('Admin-made')$$, '42501', null,
  'administrators can''t add criteria from the app yet');
select throws_ok(
  $$insert into public.evidence_fields (criteria_id, label, field_type, position)
    values ('00000000-0000-0000-0000-0000000c0001', 'Extra', 'date', 9)$$,
  '42501', null, 'administrators can''t add fields from the app yet');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000c1c1", "role": "authenticated"}', true);
select is((select count(*)::int from public.criteria where id::text like '00000000-0000-0000-0000-0000000c000%'), 0,
  'a community member sees no criteria');
select is((select count(*)::int from public.evidence_fields where criteria_id::text like '00000000-0000-0000-0000-0000000c000%'), 0,
  'a community member sees no fields');

reset role;
set local role anon;
select throws_ok($$select count(*) from public.criteria$$, '42501', null,
  'anonymous users cannot read criteria');
select throws_ok($$select count(*) from public.evidence_fields$$, '42501', null,
  'anonymous users cannot read fields');
reset role;

-- Retiring a criterion hides it and its fields from farms.
update public.criteria set active = false where id = '00000000-0000-0000-0000-0000000c0001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000c1f1", "role": "authenticated"}', true);
select is((select count(*)::int from public.criteria where id::text like '00000000-0000-0000-0000-0000000c000%'), 0,
  'a retired criterion disappears for farms');
select is((select count(*)::int from public.evidence_fields where criteria_id::text like '00000000-0000-0000-0000-0000000c000%'), 0,
  'and so do its fields');
reset role;

select * from finish();
rollback;
