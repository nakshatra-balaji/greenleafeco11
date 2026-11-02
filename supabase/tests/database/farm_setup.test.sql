begin;
create extension if not exists pgtap with schema extensions;
select plan(15);
insert into auth.users(id, email, raw_user_meta_data) values
('00000000-0000-0000-0000-0000000000e1', 'setup-farm@example.com', '{"name":"Farm", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-0000000000e2', 'setup-other@example.com', '{"name":"Other", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-0000000000e3', 'setup-member@example.com', '{"name":"Member", "role":"community_member", "consent_version":"v1"}');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e1"}', true);
select throws_ok($$select public.complete_farm_setup('Bio')$$, '22023', null, 'completion needs a farm');
insert into public.farms(profile_id, farm_name) values ('00000000-0000-0000-0000-0000000000e1', 'Setup Farm');
select throws_ok($$select public.complete_farm_setup('Bio')$$, '22023', null, 'completion needs location and selections');
update public.farms set address_street='1420 Meadowbrook Road', address_city='Salinas', address_state='California', address_zip='93901';
select throws_ok($$select public.complete_farm_setup('Bio')$$, '22023', null, 'completion needs selections');
select throws_ok($$update public.farms set produce_selections = '{}'$$, '23514', null, 'empty selections rejected');
select lives_ok($$update public.farms set produce_selections = array['Vegetables','Maple Syrup']$$, 'owner can save categories and custom produce');
select throws_ok($$update public.farms set setup_at = now()$$, '42501', null, 'completion timestamp is server controlled');
select throws_ok($$select public.complete_farm_setup(repeat('x',2001))$$, '22023', null, 'bio length enforced on server');
select lives_ok($$select public.complete_farm_setup('  Our farm bio  ')$$, 'owner completes setup');
select ok((select setup_at is not null and description = 'Our farm bio' and not listed_status and not approval_status from public.farms), 'completion saves bio without publishing or approving');
select is((select (public.complete_farm_setup('Changed on retry')).setup_at), (select setup_at from public.farms), 'retry preserves timestamp');
select is((select description from public.farms), 'Our farm bio', 'retry preserves completed bio');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e2"}', true);
select is((select count(*)::int from public.farms), 0, 'another farm cannot read selections or address');
select throws_ok($$select public.complete_farm_setup('Hacked')$$, '22023', null, 'another farm cannot complete someone else setup');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e3"}', true);
select throws_ok($$select public.complete_farm_setup('Bio')$$, '42501', null, 'community members cannot complete farm setup');
reset role;
set local role anon;
select throws_ok($$select public.complete_farm_setup('Bio')$$, '42501', null, 'anonymous callers denied');
reset role;
select * from finish();
rollback;
