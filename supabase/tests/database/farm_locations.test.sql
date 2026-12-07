-- Farm locations (farm map plan step 1; decided 2026-12-02): the point's
-- rules; a farm chooses only whether its exact point is shown, and places its
-- own pin only through set_farm_location(); a changed address clears the
-- point; only the server records geocoding, for the address it looked up and
-- never over the farm's pin; the hourly job's list and request; farm browsing
-- shows the exact point only when the farm chose to, and rounds it otherwise;
-- and the audit log hides the coordinates. Every farm here is named "Zgeo",
-- so the seed's farms don't matter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(43);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000a10c0001', 'zgeo-exact@example.com', '{"name": "Exact Owner", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000a10c0002', 'zgeo-approx@example.com', '{"name": "Approx Owner", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000a10c0003', 'zgeo-none@example.com', '{"name": "None Owner", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000a10c0004', 'zgeo-pinner@example.com', '{"name": "Pinner", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000a10c0005', 'zgeo-nofarm@example.com', '{"name": "No Farm Yet", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000a10c0006', 'zgeo-member@example.com', '{"name": "Member", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000a10c0007', 'zgeo-admin@example.com', '{"name": "Admin", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000a10c0008', 'zgeo-setup@example.com', '{"name": "Mid Setup", "role": "farm", "consent_version": "v1"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000a10c0007';

insert into public.farms (id, profile_id, farm_name, address_street, address_city, address_state, address_zip, setup_at, approval_status) values
  ('00000000-0000-0000-0000-0000a10cf001', '00000000-0000-0000-0000-0000a10c0001', 'Zgeo Exact', '1 Field Rd', 'Salinas', 'California', '93901', now(), true),
  ('00000000-0000-0000-0000-0000a10cf002', '00000000-0000-0000-0000-0000a10c0002', 'Zgeo Approx', '2 Orchard Ln', 'Hood River', 'Oregon', '97031', now(), true),
  ('00000000-0000-0000-0000-0000a10cf003', '00000000-0000-0000-0000-0000a10c0003', 'Zgeo None', '3 Cinder Rd', 'Flagstaff', 'Arizona', '86001', now(), true),
  ('00000000-0000-0000-0000-0000a10cf004', '00000000-0000-0000-0000-0000a10c0004', 'Zgeo Pinner', '4 Barn Way', 'Ames', 'Iowa', '50010', now(), true),
  ('00000000-0000-0000-0000-0000a10cf008', '00000000-0000-0000-0000-0000a10c0008', 'Zgeo Mid Setup', null, null, null, null, null, false);
update public.farms set listed_status = true where farm_name in ('Zgeo Exact', 'Zgeo Approx', 'Zgeo None', 'Zgeo Pinner');
update public.farms
set latitude = 36.661234, longitude = -121.604567, location_source = 'geocoded', location_precision = 'address',
    located_at = now(), show_exact_location = true
where farm_name = 'Zgeo Exact';
update public.farms
set latitude = 45.689876, longitude = -121.542043, location_source = 'farm', location_precision = 'farm', located_at = now()
where farm_name = 'Zgeo Approx';

-- The point's rules.
select is((select show_exact_location from public.farms where farm_name = 'Zgeo None'), false, 'exact location is off by default');
select throws_ok($$update public.farms set latitude = 40 where farm_name = 'Zgeo None'$$, '23514', null,
  'a point needs both coordinates and how it was found');
select throws_ok($$update public.farms set latitude = 95, longitude = 0, location_source = 'geocoded', location_precision = 'address', located_at = now()
  where farm_name = 'Zgeo None'$$, '23514', null, 'and coordinates in range');
select throws_ok($$update public.farms set latitude = 40, longitude = -100, location_source = 'farm', location_precision = 'address', located_at = now()
  where farm_name = 'Zgeo None'$$, '23514', null, 'and a farm pin is always farm precision');

-- What a farm may change itself.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000a10c0004"}', true);
update public.farms set show_exact_location = true where profile_id = '00000000-0000-0000-0000-0000a10c0004';
select is((select show_exact_location from public.farms where profile_id = '00000000-0000-0000-0000-0000a10c0004'), true,
  'a farm turns on showing its exact location');
select throws_ok($$update public.farms set latitude = 41 where profile_id = '00000000-0000-0000-0000-0000a10c0004'$$,
  '42501', null, 'but can''t write its coordinates directly');
select throws_ok($$update public.farms set location_source = 'geocoded' where profile_id = '00000000-0000-0000-0000-0000a10c0004'$$,
  '42501', null, 'or say how its point was found');

-- set_farm_location().
select is(
  (select row(latitude, longitude, location_source, location_precision)::text
   from public.set_farm_location(42.03456789, -93.62012345)),
  row(42.034568::numeric(8, 6), -93.620123::numeric(9, 6), 'farm'::public.farm_location_source, 'farm'::public.farm_location_precision)::text,
  'a farm places its own pin, rounded to six places'
);
select ok((select located_at is not null from public.farms where farm_name = 'Zgeo Pinner'), 'with when it was placed');
select is(
  (select array_agg(key order by key) from public.set_farm_location(42.03, -93.62) r, jsonb_object_keys(to_jsonb(r)) key),
  array['latitude', 'located_at', 'location_precision', 'location_source', 'longitude'],
  'and it returns only the new point, never who approved the farm (20261204100000)'
);
select is((select latitude from public.farms where farm_name = 'Zgeo Exact'), null::numeric,
  'other farms'' rows aren''t visible to it') ;
select throws_ok($$select public.set_farm_location(null, -93)$$, '22023', null, 'both coordinates are needed');
select throws_ok($$select public.set_farm_location(48.8566, 2.3522)$$, '22023', null, 'and a point in the United States');
select lives_ok($$select public.set_farm_location(21.3069, -157.8583)$$, 'Hawaii is in');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000a10c0005"}', true);
select throws_ok($$select public.set_farm_location(42, -93)$$, '55000', null, 'a farm account with no farm yet is told to start setup');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000a10c0006"}', true);
select throws_ok($$select public.set_farm_location(42, -93)$$, '42501', null, 'a community member can''t place a pin');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000a10c0007"}', true);
select throws_ok($$select public.set_farm_location(42, -93)$$, '42501', null, 'nor can an administrator');
reset role;
set local role anon;
select throws_ok($$select public.set_farm_location(42, -93)$$, '42501', null, 'nor anyone signed out');
reset role;
select is((select latitude from public.farms where farm_name = 'Zgeo Exact'), 36.661234::numeric(8, 6), 'and another farm''s point is unchanged');

-- A changed address clears the point; the same address saved again doesn't.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000a10c0004"}', true);
update public.farms set address_street = '4 Barn Way', address_city = 'Ames', address_state = 'Iowa', address_zip = '50010'
where profile_id = '00000000-0000-0000-0000-0000a10c0004';
select ok((select latitude is not null from public.farms where farm_name = 'Zgeo Pinner'), 'saving the same address keeps the point');
update public.farms set address_city = 'Boone' where profile_id = '00000000-0000-0000-0000-0000a10c0004';
reset role;
select ok((select latitude is null and longitude is null and location_source is null and location_precision is null
  and located_at is null and geocode_attempted_at is null from public.farms where farm_name = 'Zgeo Pinner'),
  'a changed address clears the point and the last attempt');

-- record_farm_geocode(), for the server only.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000a10c0003"}', true);
select throws_ok($$select public.record_farm_geocode('00000000-0000-0000-0000-0000a10cf003', '3 Cinder Rd', 'Flagstaff', 'Arizona', '86001', 35.2, -111.6, 'address')$$,
  '42501', null, 'a farm can''t record its own geocoding');
reset role;
set local role service_role;
select is(public.record_farm_geocode('00000000-0000-0000-0000-0000a10cf003', '3 Cinder Rd', 'Flagstaff', 'Arizona', '86999', 35.2, -111.6, 'address'),
  false, 'nothing is saved for an address that has changed since the lookup');
select ok((select latitude is null from public.farms where farm_name = 'Zgeo None'), 'so the farm still has no point');
select is(public.record_farm_geocode('00000000-0000-0000-0000-0000a10cf003', '3 Cinder Rd', 'Flagstaff', 'Arizona', '86001'),
  false, 'no match saves no point');
select ok((select latitude is null and geocode_attempted_at is not null from public.farms where farm_name = 'Zgeo None'),
  'but records the attempt');
select is(public.record_farm_geocode('00000000-0000-0000-0000-0000a10cf003', '3 Cinder Rd', 'Flagstaff', 'Arizona', '86001', 35.19825, -111.65127, 'address'),
  true, 'a match for the address looked up is saved');
select ok((select latitude = 35.198250 and location_source = 'geocoded' and location_precision = 'address' and located_at is not null
  from public.farms where farm_name = 'Zgeo None'), 'as geocoded, with its precision');
select is(public.record_farm_geocode('00000000-0000-0000-0000-0000a10cf002', '2 Orchard Ln', 'Hood River', 'Oregon', '97031', 45.7, -121.5, 'address'),
  false, 'geocoding never replaces the farm''s own pin');
select throws_ok($$select public.record_farm_geocode('00000000-0000-0000-0000-0000a10cf003', '3 Cinder Rd', 'Flagstaff', 'Arizona', '86001', 35.2, -111.6, 'farm')$$,
  '22023', null, 'and can''t claim the farm placed it');
select throws_ok($$select public.record_farm_geocode('00000000-0000-0000-0000-0000a10cf003', '3 Cinder Rd', 'Flagstaff', 'Arizona', '86001', 35.2, null, 'address')$$,
  '22023', null, 'and a point needs every part');

-- The hourly job's list and request.
select is(
  (select string_agg(id::text, ',') from public.farms_needing_location() where id::text like '00000000-0000-0000-0000-0000a10cf%'),
  '00000000-0000-0000-0000-0000a10cf004',
  'farms that finished setup with no point and no attempt today are listed; not one mid-setup, tried today, or with a point'
);
select throws_ok($$select * from public.farms_needing_location(0)$$, '22023', null, 'the page size is checked');
reset role;
set local role authenticated;
select throws_ok($$select * from public.farms_needing_location()$$, '42501', null, 'signed-in users can''t list them');
select throws_ok($$select public.request_farm_geocoding()$$, '42501', null, 'or ask for a run');
reset role;
select is(public.request_farm_geocoding(), null::bigint, 'a run does nothing until the Vault secrets are set');
select is((select count(*)::integer from cron.job where jobname = 'farm-geocoding' and schedule = '41 * * * *'), 1, 'and it is scheduled hourly');

-- Farm browsing's public point.
select set_config('zgeo.approx', (select public_id::text from public.farms where farm_name = 'Zgeo Approx'), true);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000a10c0006"}', true);
select is(
  (select f -> 'location' from jsonb_array_elements(public.list_public_farms(p_search => 'Zgeo Exact') -> 'farms') f),
  '{"latitude": 36.661234, "longitude": -121.604567, "exact": true}'::jsonb,
  'a farm that chose to show its exact point is shown exactly'
);
select is(
  (select f -> 'location' from jsonb_array_elements(public.list_public_farms(p_search => 'Zgeo Approx') -> 'farms') f),
  '{"latitude": 45.69, "longitude": -121.54, "exact": false}'::jsonb,
  'others are rounded to two places'
);
select is(
  (select f -> 'location' from jsonb_array_elements(public.list_public_farms(p_search => 'Zgeo Pinner') -> 'farms') f),
  'null'::jsonb,
  'a farm with no point has none'
);
select is(public.get_public_farm(current_setting('zgeo.approx')::uuid) -> 'location',
  '{"latitude": 45.69, "longitude": -121.54, "exact": false}'::jsonb, 'and the farm''s page shows the same');
select ok(public.list_public_farms(p_search => 'Zgeo')::text !~ '45\.689876|121\.542043|located_at|location_source|geocode',
  'the exact point and how it was found never appear for a farm that didn''t choose to show it');
reset role;

-- The audit log.
select is(audit.changed_fields('farms', '{"latitude": 1, "longitude": 2, "show_exact_location": false}', '{"latitude": 3, "longitude": 4, "show_exact_location": true}'),
  '[{"name": "latitude", "private": true}, {"name": "longitude", "private": true},
    {"name": "show_exact_location", "new": true, "old": false, "private": false}]'::jsonb,
  'the audit log hides a farm''s coordinates, but not its choice');

select * from finish();
rollback;
