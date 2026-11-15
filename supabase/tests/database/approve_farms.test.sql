-- Administrators approving farms (GLE-149; docs/api.md §6.12): who can list
-- and approve, what the list shows, paging, farms still in setup, approving
-- twice, the approval record and who can read it, and approvals made by SQL.
begin;
create extension if not exists pgtap with schema extensions;
select plan(38);

-- People: two administrators, a reviewer, a community member, and four farms.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000149ad01', 'gle149-admin-a@example.com', '{"name": "Admin A", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-00000149ad02', 'gle149-admin-b@example.com', '{"name": "Admin B", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-00000149ee01', 'gle149-reviewer@example.com', '{"name": "Reviewer", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-00000149cc01', 'gle149-member@example.com', '{"name": "Member", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-00000149f001', 'gle149-w1@example.com', '{"name": "Wendy", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-00000149f002', 'gle149-w2@example.com', '{"name": "Walt", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-00000149f003', 'gle149-setup@example.com', '{"name": "Sam", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-00000149f004', 'gle149-approved@example.com', '{"name": "Pat", "role": "farm", "consent_version": "v1"}');
update public.profiles set role = 'admin'
where id in ('00000000-0000-0000-0000-00000149ad01', '00000000-0000-0000-0000-00000149ad02');
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-00000149ee01';

-- Two farms waiting, from long ago so they come first in the list; one still
-- in setup; and one already approved, which waited longest of all.
insert into public.farms (id, profile_id, farm_name, contact_person, contact_phone, contact_email,
  address_street, address_city, address_state, address_zip, description, setup_at, approval_status) values
  ('00000000-0000-0000-0000-00000149fa01', '00000000-0000-0000-0000-00000149f001', 'Waiting One', 'Wendy', '555-0101',
   'w1@example.com', '1 Farm Road', 'Ithaca', 'New York', '14850', 'Vegetables.', '2000-01-01 00:00+00', false),
  ('00000000-0000-0000-0000-00000149fa02', '00000000-0000-0000-0000-00000149f002', 'Waiting Two', 'Walt', null,
   null, '2 Farm Road', 'Salinas', 'California', '93901', null, '2000-01-02 00:00+00', false),
  ('00000000-0000-0000-0000-00000149fa03', '00000000-0000-0000-0000-00000149f003', 'Still In Setup', null, null,
   null, null, null, null, null, null, null, false),
  ('00000000-0000-0000-0000-00000149fa04', '00000000-0000-0000-0000-00000149f004', 'Approved Already', null, null,
   null, '4 Farm Road', 'Fresno', 'California', '93650', null, '1999-12-31 00:00+00', true);

update public.farms set public_id = '00000000-0000-0000-0000-00000149bb01' where id = '00000000-0000-0000-0000-00000149fa01';

insert into public.criteria (id, name, badge_type_id) values
  ('00000000-0000-0000-0000-00000149c001', 'Approval test criterion', 'b4d9e000-0000-0000-0000-000000000001');

-- The approval record.
select has_column('public', 'farms', 'approved_at', 'farms record when they were approved');
select has_column('public', 'farms', 'approved_by', 'farms record who approved them');
select fk_ok('public', 'farms', 'approved_by', 'public', 'profiles', 'id', 'the approver is a profile');
select results_eq(
  $$select approved_at = now(), approved_by is null from public.farms where id = '00000000-0000-0000-0000-00000149fa04'$$,
  $$values (true, true)$$,
  'a farm created approved, outside the app, records the time but no approver'
);

-- Only administrators list the farms waiting for approval.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000149cc01", "role": "authenticated"}', true);
select throws_ok($$select * from public.farms_awaiting_approval()$$, '42501', null, 'community members cannot list waiting farms');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000149f001", "role": "authenticated"}', true);
select throws_ok($$select * from public.farms_awaiting_approval()$$, '42501', null, 'farms cannot list waiting farms');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000149ee01", "role": "authenticated"}', true);
select throws_ok($$select * from public.farms_awaiting_approval()$$, '42501', null, 'reviewers cannot list waiting farms');
reset role;
set local role anon;
select throws_ok($$select * from public.farms_awaiting_approval()$$, '42501', null, 'signed-out callers cannot list waiting farms');
reset role;

-- What an administrator sees.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000149ad01", "role": "authenticated"}', true);
select results_eq(
  $$select id from public.farms_awaiting_approval(2)$$,
  $$values ('00000000-0000-0000-0000-00000149fa01'::uuid), ('00000000-0000-0000-0000-00000149fa02'::uuid)$$,
  'lists farms waiting for approval, oldest first, leaving out approved farms'
);
select ok(
  not exists (select 1 from public.farms_awaiting_approval(100) where id = '00000000-0000-0000-0000-00000149fa03'),
  'leaves out farms still in setup'
);
select results_eq(
  $$select farm_name, contact_person, contact_phone, contact_email, address_street, address_city,
      address_state, address_zip, description, signed_up_at, setup_at
    from public.farms_awaiting_approval(1)$$,
  $$values ('Waiting One', 'Wendy', '555-0101', 'w1@example.com', '1 Farm Road', 'Ithaca',
      'New York', '14850', 'Vegetables.', now(), '2000-01-01 00:00+00'::timestamptz)$$,
  'shows the farm''s name, contact details, full address, bio, sign-up date, and when it finished setup'
);
select results_eq(
  $$select id from public.farms_awaiting_approval(1, '2000-01-01 00:00+00', '00000000-0000-0000-0000-00000149fa01')$$,
  $$values ('00000000-0000-0000-0000-00000149fa02'::uuid)$$,
  'the next page starts after the last farm of the page before'
);
select throws_ok($$select * from public.farms_awaiting_approval(0)$$, '22023', null, 'a page has at least one farm');
select throws_ok($$select * from public.farms_awaiting_approval(101)$$, '22023', null, 'a page has at most 100 farms');
select throws_ok(
  $$select * from public.farms_awaiting_approval(10, '2000-01-01 00:00+00', null)$$,
  '22023', null, 'a page cursor needs both values'
);

-- Only administrators approve.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000149f001", "role": "authenticated"}', true);
select throws_ok($$select public.approve_farm('00000000-0000-0000-0000-00000149fa01')$$, '42501', null, 'a farm cannot approve itself');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000149ee01", "role": "authenticated"}', true);
select throws_ok($$select public.approve_farm('00000000-0000-0000-0000-00000149fa01')$$, '42501', null, 'reviewers cannot approve farms');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000149cc01", "role": "authenticated"}', true);
select throws_ok($$select public.approve_farm('00000000-0000-0000-0000-00000149fa01')$$, '42501', null, 'community members cannot approve farms');
reset role;
set local role anon;
select throws_ok($$select public.approve_farm('00000000-0000-0000-0000-00000149fa01')$$, '42501', null, 'signed-out callers cannot approve farms');
reset role;

-- An administrator approves.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000149ad01", "role": "authenticated"}', true);
select throws_ok($$select public.approve_farm('00000000-0000-0000-0000-00000149fa03')$$, '55000', null, 'a farm still in setup cannot be approved');
select throws_ok($$select public.approve_farm('00000000-0000-0000-0000-0000014900ff')$$, '42501', null, 'an unknown farm cannot be approved');
select is(
  (public.approve_farm('00000000-0000-0000-0000-00000149fa01')).approval_status, true,
  'an administrator approves a farm that has finished setup'
);
select ok(
  not exists (select 1 from public.farms_awaiting_approval(100) where id = '00000000-0000-0000-0000-00000149fa01'),
  'an approved farm is no longer waiting'
);
reset role;
select results_eq(
  $$select approved_at = now(), approved_by from public.farms where id = '00000000-0000-0000-0000-00000149fa01'$$,
  $$values (true, '00000000-0000-0000-0000-00000149ad01'::uuid)$$,
  'the approval records when, and which administrator'
);

-- Approving again, as a retry or by a second administrator, changes nothing.
update public.farms set approved_at = '2026-01-01 00:00+00' where id = '00000000-0000-0000-0000-00000149fa01';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000149ad02", "role": "authenticated"}', true);
select is(
  (public.approve_farm('00000000-0000-0000-0000-00000149fa01')).approved_by, '00000000-0000-0000-0000-00000149ad01'::uuid,
  'approving an approved farm returns it with its first approver'
);
reset role;
select is(
  (select approved_at from public.farms where id = '00000000-0000-0000-0000-00000149fa01'), '2026-01-01 00:00+00'::timestamptz,
  'approving an approved farm keeps its approval time'
);

-- The approved farm can now work, and reads when it was approved but not by whom.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000149f001", "role": "authenticated"}', true);
select lives_ok(
  $$insert into public.evidence_submissions (farm_id, criteria_id)
    values ('00000000-0000-0000-0000-00000149fa01', '00000000-0000-0000-0000-00000149c001')$$,
  'an approved farm can start evidence'
);
select is((select approved_at from public.farms), '2026-01-01 00:00+00'::timestamptz, 'a farm reads when it was approved');
select is((select public_id from public.farms), '00000000-0000-0000-0000-00000149bb01'::uuid, 'a farm reads its own public ID');
select throws_ok($$select approved_by from public.farms$$, '42501', null, 'a farm cannot read which administrator approved it');
select throws_ok($$select * from public.farms$$, '42501', null, 'farm columns are read by name');
select throws_ok($$update public.farms set approved_at = now()$$, '42501', null, 'a farm cannot set its approval time');
select throws_ok(
  $$update public.farms set approved_by = '00000000-0000-0000-0000-00000149f001'$$,
  '42501', null, 'a farm cannot set its approver'
);

-- Administrators read farms only through the functions.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000149ad01", "role": "authenticated"}', true);
select is((select count(*) from public.farms)::int, 0, 'administrators cannot read the farms table directly');
reset role;

-- Approvals made by SQL, as in dev-env-setup, are recorded without an approver.
-- The SQL editor has no signed-in user.
select set_config('request.jwt.claims', '', true);
update public.farms set approval_status = true where id = '00000000-0000-0000-0000-00000149fa02';
select results_eq(
  $$select approved_at = now(), approved_by is null from public.farms where id = '00000000-0000-0000-0000-00000149fa02'$$,
  $$values (true, true)$$,
  'an approval made by SQL records the time but no approver'
);

-- Deleting the approver's account keeps the approval.
delete from auth.users where id = '00000000-0000-0000-0000-00000149ad01';
select results_eq(
  $$select approval_status, approved_at, approved_by from public.farms where id = '00000000-0000-0000-0000-00000149fa01'$$,
  $$values (true, '2026-01-01 00:00+00'::timestamptz, null::uuid)$$,
  'deleting the approver keeps the farm approved, without an approver'
);

-- The SQL safeguard: removing approval clears the record.
update public.farms set approval_status = false where id = '00000000-0000-0000-0000-00000149fa01';
select results_eq(
  $$select approved_at, approved_by from public.farms where id = '00000000-0000-0000-0000-00000149fa01'$$,
  $$values (null::timestamptz, null::uuid)$$,
  'removing approval clears when and by whom'
);
select throws_ok(
  $$update public.farms set approved_at = now() where id = '00000000-0000-0000-0000-00000149fa03'$$,
  '23514', null, 'only an approved farm has an approval time'
);

select * from finish();
rollback;
