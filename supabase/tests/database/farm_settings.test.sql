-- Farm settings: after setup, a farm edits its own details directly, and the
-- bio limit and full address still hold.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users(id, email, raw_user_meta_data) values
('00000000-0000-0000-0000-0000000000f1', 'settings-farm@example.com', '{"name":"Farm", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-0000000000f2', 'settings-new@example.com', '{"name":"New", "role":"farm", "consent_version":"v1"}');

set local role authenticated;

-- A farm partway through setup can save a partial address.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f2"}', true);
insert into public.farms(profile_id, farm_name) values ('00000000-0000-0000-0000-0000000000f2', 'New Farm');
select lives_ok($$update public.farms set address_city = 'Salinas'$$, 'a farm in setup may have a partial address');

-- A farm that has finished setup.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f1"}', true);
insert into public.farms(profile_id, farm_name) values ('00000000-0000-0000-0000-0000000000f1', 'Settings Farm');
update public.farms set address_street = '1 Road', address_city = 'Salinas', address_state = 'California', address_zip = '93901';
select public.complete_farm_setup('Bio');

select lives_ok(
  $$update public.farms set farm_name = 'Renamed Farm', contact_person = 'Pat', contact_phone = '555-0100',
    contact_email = 'pat@example.com', address_street = '2 Lane', address_city = 'Fresno',
    address_state = 'Texas', address_zip = '75001', description = 'New bio'$$,
  'the owner edits every settings field in one update');
select ok(
  (select farm_name = 'Renamed Farm' and address_city = 'Fresno' and description = 'New bio' from public.farms),
  'the edits are saved');
select lives_ok($$update public.farms set description = repeat('x', 2000)$$, 'a 2,000-character bio is allowed');
select throws_ok($$update public.farms set description = repeat('x', 2001)$$, '23514', null, 'a longer bio is rejected');
select lives_ok($$update public.farms set description = null, contact_phone = null$$, 'optional fields can be cleared');
select throws_ok($$update public.farms set address_city = '  '$$, '23514', null, 'a finished farm cannot blank its city');
select throws_ok($$update public.farms set address_zip = null$$, '23514', null, 'a finished farm cannot clear its ZIP');
select throws_ok($$update public.farms set farm_name = ''$$, '23514', null, 'the farm name stays required');
select throws_ok($$update public.farms set listed_status = true$$, '42501', null, 'settings cannot publish the farm');

reset role;
select * from finish();
rollback;
