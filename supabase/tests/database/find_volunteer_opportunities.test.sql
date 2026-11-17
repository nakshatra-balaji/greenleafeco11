-- Finding volunteer opportunities (admin and volunteering plan entry 5.2):
-- who sees which, full ones marked, the caller's own signup, the farm filter,
-- paging, and farm browsing's "volunteers needed".
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- The checks below count listed farms and their opportunities, so ones
-- already in this database, such as the seeded ones, are unlisted first.
update public.farms set listed_status = false where listed_status;

insert into auth.users(id, email, raw_user_meta_data) values
('00000000-0000-0000-0000-000000180a01', 'fo-farm1@example.com', '{"name":"Farmer One", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000180a02', 'fo-farm2@example.com', '{"name":"Farmer Two", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000180a03', 'fo-farm3@example.com', '{"name":"Farmer Three", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000180a04', 'fo-farm4@example.com', '{"name":"Farmer Four", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000180b01', 'fo-ana@example.com', '{"name":"Ana", "role":"community_member", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000180b02', 'fo-ben@example.com', '{"name":"Ben", "role":"community_member", "consent_version":"v1"}');

insert into public.farms (id, public_id, profile_id, farm_name, address_street, address_city, address_state, address_zip, setup_at, approval_status, listed_status) values
('00000000-0000-0000-0000-000000180f01', '00000000-0000-0000-0000-000000180e01', '00000000-0000-0000-0000-000000180a01', 'Open Fields', '1 Hidden Road', 'Salinas', 'California', '93901', now(), true, true),
('00000000-0000-0000-0000-000000180f02', '00000000-0000-0000-0000-000000180e02', '00000000-0000-0000-0000-000000180a02', 'Full House Farm', '2 Hidden Road', 'Bend', 'Oregon', '97701', now(), true, true),
('00000000-0000-0000-0000-000000180f03', '00000000-0000-0000-0000-000000180e03', '00000000-0000-0000-0000-000000180a03', 'Unlisted Farm', '3 Hidden Road', 'Ames', 'Iowa', '50010', now(), true, false),
('00000000-0000-0000-0000-000000180f04', '00000000-0000-0000-0000-000000180e04', '00000000-0000-0000-0000-000000180a04', 'Waiting Farm', '4 Hidden Road', 'Austin', 'Texas', '73301', now(), false, false);

insert into public.volunteer_opportunities (id, farm_id, title, capacity, start_at, end_at, token_amt, status) values
('00000000-0000-0000-0000-000000180c01', '00000000-0000-0000-0000-000000180f01', 'Planting day', 2, now() + interval '3 days', now() + interval '3 days 2 hours', 20, 'accepting_volunteers'),
('00000000-0000-0000-0000-000000180c02', '00000000-0000-0000-0000-000000180f01', 'Harvest morning', 1, now() + interval '1 day', now() + interval '1 day 2 hours', 15, 'accepting_volunteers'),
('00000000-0000-0000-0000-000000180c03', '00000000-0000-0000-0000-000000180f01', 'Stopped day', 5, now() + interval '2 days', now() + interval '2 days 2 hours', 10, 'not_accepting_volunteers'),
('00000000-0000-0000-0000-000000180c04', '00000000-0000-0000-0000-000000180f03', 'Unlisted day', 5, now() + interval '2 days', now() + interval '2 days 2 hours', 10, 'accepting_volunteers'),
('00000000-0000-0000-0000-000000180c05', '00000000-0000-0000-0000-000000180f02', 'One spot left', 1, now() + interval '5 days', now() + interval '5 days 2 hours', 30, 'accepting_volunteers'),
('00000000-0000-0000-0000-000000180c07', '00000000-0000-0000-0000-000000180f04', 'Waiting farm day', 5, now() + interval '2 days', now() + interval '2 days 2 hours', 10, 'accepting_volunteers');

-- One that has already started: 4.1's rule refuses a past start, so it's
-- switched off for this insert only. The whole test is rolled back.
alter table public.volunteer_opportunities disable trigger volunteer_opportunities_check;
insert into public.volunteer_opportunities (id, farm_id, title, capacity, start_at, end_at, token_amt) values
('00000000-0000-0000-0000-000000180c06', '00000000-0000-0000-0000-000000180f01', 'Under way', 5, now() - interval '1 hour', now() + interval '1 hour', 10);
alter table public.volunteer_opportunities enable trigger volunteer_opportunities_check;

insert into public.volunteer_signups (id, volunteer_opportunity_id, profile_id, status, cancelled_at) values
('00000000-0000-0000-0000-000000180d01', '00000000-0000-0000-0000-000000180c01', '00000000-0000-0000-0000-000000180b01', 'signed_up', null),
('00000000-0000-0000-0000-000000180d02', '00000000-0000-0000-0000-000000180c02', '00000000-0000-0000-0000-000000180b02', 'signed_up', null),
('00000000-0000-0000-0000-000000180d05', '00000000-0000-0000-0000-000000180c05', '00000000-0000-0000-0000-000000180b01', 'cancelled', now()),
('00000000-0000-0000-0000-000000180d06', '00000000-0000-0000-0000-000000180c05', '00000000-0000-0000-0000-000000180b02', 'signed_up', null);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000180b01"}', true);

-- What a member finds.
select is((select string_agg(title, ', ' order by start_at, id) from public.list_volunteer_opportunities()),
  'Harvest morning, Planting day, One spot left', 'upcoming opportunities that are accepting volunteers, soonest first');
select ok((select count(*) = 0 from public.list_volunteer_opportunities()
  where title in ('Stopped day', 'Under way', 'Unlisted day', 'Waiting farm day')),
  'no stopped or started opportunity, and none from an unlisted or unapproved farm');
select ok((select is_full and spots_left = 0 from public.list_volunteer_opportunities() where title = 'Harvest morning'),
  'a full one stays, marked full');
select ok((select not is_full and spots_left = 1 and capacity = 2 from public.list_volunteer_opportunities() where title = 'Planting day'),
  'with the spots left');
select is((select my_signup_id from public.list_volunteer_opportunities() where title = 'Planting day'),
  '00000000-0000-0000-0000-000000180d01'::uuid, 'and the caller''s own signup, for Withdraw');
select is((select my_signup_id from public.list_volunteer_opportunities() where title = 'One spot left'), null,
  'a withdrawn signup isn''t the caller''s signup');
select is((select my_signup_id from public.list_volunteer_opportunities() where title = 'Harvest morning'), null,
  'and someone else''s never shows');
select ok((select farm_name = 'Full House Farm' and farm_city = 'Bend' and farm_state = 'Oregon' and farm_time_zone = 'America/Los_Angeles'
  and farm_public_id = '00000000-0000-0000-0000-000000180e02' and token_amt = 30
  from public.list_volunteer_opportunities() where title = 'One spot left'), 'each with its farm, the farm''s zone, and the tokens');
select ok((select bool_and(row(o.*)::text !~* '(180f0|Hidden Road|93901|97701|fo-ana|180a0)') from public.list_volunteer_opportunities() o),
  'no internal farm ID, street, ZIP, or account appears');

-- One farm, for farm detail.
select is((select string_agg(title, ', ' order by start_at, id) from public.list_volunteer_opportunities('00000000-0000-0000-0000-000000180e01')),
  'Harvest morning, Planting day', 'the farm filter gives one farm''s upcoming opportunities');
select is((select count(*)::integer from public.list_volunteer_opportunities('00000000-0000-0000-0000-000000180e03')), 0,
  'an unlisted farm''s give nothing');

-- Paging.
select is((select title from public.list_volunteer_opportunities(null, 1)), 'Harvest morning', 'the page size is used');
select is((select string_agg(title, ', ' order by start_at, id) from public.list_volunteer_opportunities(null, 10,
    (select start_at from public.list_volunteer_opportunities() where title = 'Harvest morning'), '00000000-0000-0000-0000-000000180c02')),
  'Planting day, One spot left', 'the next page starts after the given row');
select throws_ok($$select * from public.list_volunteer_opportunities(null, 10, now(), null)$$, '22023', null, 'a cursor needs both parts');
select throws_ok($$select * from public.list_volunteer_opportunities(null, 0)$$, '22023', null, 'the page size is 1 to 100');

-- Only community members.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000180a01"}', true);
select is((select count(*)::integer from public.list_volunteer_opportunities()), 0, 'a farm finds none, not even its own');
reset role;
set local role anon;
select throws_ok($$select * from public.list_volunteer_opportunities()$$, '42501', null, 'signed out, the list is refused');
reset role;

-- Farm browsing says which farms need volunteers.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000180b01"}', true);
select is((select (f ->> 'volunteers_needed')::boolean from jsonb_array_elements(public.list_public_farms() -> 'farms') f
  where f ->> 'farm_name' = 'Open Fields'), true, 'a farm with an upcoming opportunity that has a spot left needs volunteers');
select is((select (f ->> 'volunteers_needed')::boolean from jsonb_array_elements(public.list_public_farms() -> 'farms') f
  where f ->> 'farm_name' = 'Full House Farm'), false, 'a farm whose only opportunity is full doesn''t');

reset role;
update public.volunteer_signups set status = 'cancelled', cancelled_at = now() where id = '00000000-0000-0000-0000-000000180d06';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000180b01"}', true);
select is((select (f ->> 'volunteers_needed')::boolean from jsonb_array_elements(public.list_public_farms() -> 'farms') f
  where f ->> 'farm_name' = 'Full House Farm'), true, 'until someone withdraws');

reset role;
update public.volunteer_opportunities set status = 'not_accepting_volunteers' where farm_id = '00000000-0000-0000-0000-000000180f02';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000180b01"}', true);
select is((select (f ->> 'volunteers_needed')::boolean from jsonb_array_elements(public.list_public_farms() -> 'farms') f
  where f ->> 'farm_name' = 'Full House Farm'), false, 'an opportunity that stopped accepting volunteers doesn''t count');

reset role;
update public.volunteer_opportunities set status = 'accepting_volunteers' where farm_id = '00000000-0000-0000-0000-000000180f02';
update public.volunteer_signups set status = 'signed_up', cancelled_at = null where id = '00000000-0000-0000-0000-000000180d06';
update public.volunteer_opportunities set status = 'not_accepting_volunteers' where id in ('00000000-0000-0000-0000-000000180c01', '00000000-0000-0000-0000-000000180c02');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000180b01"}', true);
select is((select (f ->> 'volunteers_needed')::boolean from jsonb_array_elements(public.list_public_farms() -> 'farms') f
  where f ->> 'farm_name' = 'Open Fields'), false, 'nor does one that has already started');
select ok((select bool_and(f ? 'volunteers_needed') from jsonb_array_elements(public.list_public_farms() -> 'farms') f),
  'every farm in the list says');
select ok(public.list_public_farms()::text !~* '(180f0|Hidden Road|93901|97701)', 'and farm browsing still shows nothing private');

reset role;
select * from finish();
rollback;
