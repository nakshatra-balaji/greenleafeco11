-- Farm time zones (admin and volunteering plan entry 4.1): set from the
-- address's state, changeable by the farm, and always present once setup
-- finishes.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

-- The state table.
select is((select count(*)::integer from public.state_time_zones), 51, 'every state and DC has a zone');
select is(public.time_zone_for_state('Arizona'), 'America/Phoenix', 'Arizona has its own zone, with no daylight saving');
select is(public.time_zone_for_state('  tennessee '), 'America/Chicago', 'a two-zone state gets the zone most of it uses, ignoring case and spaces');
select is(public.time_zone_for_state('ca'), 'America/Los_Angeles', 'a two-letter code works too');
select is(public.time_zone_for_state('Ontario'), null, 'anything else has no zone');

insert into auth.users(id, email, raw_user_meta_data) values
('00000000-0000-0000-0000-0000000177f1', 'tz-farm@example.com', '{"name":"Farm", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-0000000177f2', 'tz-other@example.com', '{"name":"Other", "role":"farm", "consent_version":"v1"}');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000177f1"}', true);
insert into public.farms(profile_id, farm_name) values ('00000000-0000-0000-0000-0000000177f1', 'Zone Farm');

select is((select time_zone from public.farms), null, 'a new farm has no zone before it gives a state');

-- Setup's Location step.
update public.farms set address_street = '1 Road', address_city = 'Salinas', address_state = 'California', address_zip = '93901';
select is((select time_zone from public.farms), 'America/Los_Angeles', 'giving a state sets its zone');
select lives_ok($$select public.complete_farm_setup('Bio')$$, 'setup finishes with the zone set');

-- Farm settings saves every field at once.
update public.farms set farm_name = 'Zone Farm', address_state = 'California';
select is((select time_zone from public.farms), 'America/Los_Angeles', 'saving the same state keeps the zone');

update public.farms set time_zone = 'America/Phoenix';
select is((select time_zone from public.farms), 'America/Phoenix', 'the farm can pick another US zone');
update public.farms set farm_name = 'Renamed', address_state = 'California';
select is((select time_zone from public.farms), 'America/Phoenix', 'its choice stays when the state is saved unchanged');

update public.farms set address_state = 'Texas';
select is((select time_zone from public.farms), 'America/Chicago', 'changing the state sets the new state''s zone');

update public.farms set address_state = 'Oregon', time_zone = 'America/Denver';
select is((select time_zone from public.farms), 'America/Denver', 'a zone picked in the same change as the state wins');

update public.farms set address_state = 'Texas';
update public.farms set address_state = 'Somewhere';
select is((select time_zone from public.farms), 'America/Chicago', 'a state with no known zone keeps the zone it had');

select throws_ok($$update public.farms set time_zone = 'Europe/London'$$, '23514', null, 'a zone outside the US is refused');
select throws_ok($$update public.farms set time_zone = 'America/Indiana/Indianapolis'$$, '23514', null, 'so is a US zone name outside the list');
select throws_ok($$update public.farms set time_zone = null$$, '23514', null, 'a farm that has finished setup always has a zone');

-- Another farm's zone is out of reach, as with its other fields.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000177f2"}', true);
update public.farms set time_zone = 'Pacific/Honolulu' where profile_id = '00000000-0000-0000-0000-0000000177f1';
reset role;
select is((select time_zone from public.farms where profile_id = '00000000-0000-0000-0000-0000000177f1'), 'America/Chicago',
  'another farm can''t change it');

set local role authenticated;
select throws_ok($$select * from public.state_time_zones$$, '42501', null, 'signed-in users can''t read the state table directly');

reset role;
select * from finish();
rollback;
