-- Administrator farm listing (admin and volunteering plan entry 3.1): every
-- farm and its private page details, stable paging, and role isolation.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000175a01', 'gle175-admin@example.com', '{"name":"Admin","role":"community_member","consent_version":"v1"}'),
  ('00000000-0000-0000-0000-000000175f01', 'gle175-farm@example.com', '{"name":"Alpha Farmer","role":"farm","consent_version":"v1"}'),
  ('00000000-0000-0000-0000-000000175f02', 'gle175-other@example.com', '{"name":"Beta Farmer","role":"farm","consent_version":"v1"}'),
  ('00000000-0000-0000-0000-000000175e01', 'gle175-reviewer@example.com', '{"name":"Reviewer","role":"community_member","consent_version":"v1"}'),
  ('00000000-0000-0000-0000-000000175c01', 'gle175-member@example.com', '{"name":"Member","role":"community_member","consent_version":"v1"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000175a01';
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-000000175e01';

insert into public.farms (
  id, profile_id, farm_name, description, setup_at, listed_status,
  approval_status, contact_person, contact_phone, contact_email,
  address_street, address_city, address_state, address_zip
) values
  ('00000000-0000-0000-0000-000000175001', '00000000-0000-0000-0000-000000175f01',
   'Alpha Acres', 'First farm', now(), true, true, 'A Farmer', '555-0101',
   'alpha@example.com', '1 Main Street', 'Albany', 'New York', '12207'),
  ('00000000-0000-0000-0000-000000175002', '00000000-0000-0000-0000-000000175f02',
   'Beta Barn', 'Second farm', null, false, false, 'B Farmer', null,
   'beta@example.com', null, 'Buffalo', 'New York', '14201');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000175a01","role":"authenticated"}', true);

select lives_ok($$select public.admin_farms()$$, 'an administrator can list every farm');
select is((select count(*) from public.admin_farms() where id in (
  '00000000-0000-0000-0000-000000175001', '00000000-0000-0000-0000-000000175002'
)), 2::bigint, 'the list includes approved and waiting farms');
select is((select string_agg(farm_name, ', ' order by farm_name) from public.admin_farms()
  where id in ('00000000-0000-0000-0000-000000175001', '00000000-0000-0000-0000-000000175002')),
  'Alpha Acres, Beta Barn', 'farms are ordered by name');
select ok((select approval_status and listed_status and approved_at is not null from public.admin_farms()
  where id = '00000000-0000-0000-0000-000000175001'), 'approval and listing state are returned');
select is((select address_street from public.admin_farms() where id = '00000000-0000-0000-0000-000000175001'),
  '1 Main Street', 'the administrator receives the full address');
select is((select contact_email from public.admin_farms() where id = '00000000-0000-0000-0000-000000175001'),
  'alpha@example.com', 'the administrator receives contact details');
select is((select count(*) from public.admin_farms(1)), 1::bigint, 'the requested page size is observed');
select is((select farm_name from public.admin_farms(50, 'Alpha Acres', '00000000-0000-0000-0000-000000175001')
  where id in ('00000000-0000-0000-0000-000000175001', '00000000-0000-0000-0000-000000175002')),
  'Beta Barn', 'the cursor resumes after the last name and ID');
select throws_ok($$select public.admin_farms(0)$$, '22023', null, 'a page has at least one farm');
select throws_ok($$select public.admin_farms(101)$$, '22023', null, 'a page has at most 100 farms');
select throws_ok($$select public.admin_farms(50, 'Alpha Acres', null)$$, '22023', null, 'a cursor needs both values');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000175f01","role":"authenticated"}', true);
select throws_ok($$select public.admin_farms()$$, '42501', null, 'a farm cannot use the administrator list');
select is((select count(*) from public.farms), 1::bigint, 'a farm still reads only its own row directly');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000175e01","role":"authenticated"}', true);
select throws_ok($$select public.admin_farms()$$, '42501', null, 'a reviewer cannot use the administrator list');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000175c01","role":"authenticated"}', true);
select throws_ok($$select public.admin_farms()$$, '42501', null, 'a community member cannot use the administrator list');

reset role;
set local role anon;
select throws_ok($$select public.admin_farms()$$, '42501', null, 'a signed-out caller cannot use the administrator list');
select is((select count(*) from public.farms), 0::bigint, 'a signed-out caller reads no farm rows directly');

reset role;
select * from finish();
rollback;
