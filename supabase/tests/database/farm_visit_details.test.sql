-- A farm's street address and contact details, for members who need to find
-- or reach it (decided 2026-12-09; api.md §6.25): an open signup or a
-- redemption waiting for pickup gives them; a withdrawn, decided, or
-- cancelled signup, a redemption handed over, other roles, and anonymous
-- callers get nothing; the point is left out when it matched only the ZIP
-- code; and My volunteering gives each farm's public ID.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users(id, email, raw_user_meta_data) values
('00000000-0000-0000-0000-000000209a01', 'fv-pin@example.com', '{"name":"Pin Farmer", "role":"farm", "consent_version":"v2"}'),
('00000000-0000-0000-0000-000000209a02', 'fv-zip@example.com', '{"name":"Zip Farmer", "role":"farm", "consent_version":"v2"}'),
('00000000-0000-0000-0000-000000209a03', 'fv-street@example.com', '{"name":"Street Farmer", "role":"farm", "consent_version":"v2"}'),
('00000000-0000-0000-0000-000000209b01', 'fv-ana@example.com', '{"name":"Ana", "role":"community_member", "consent_version":"v2"}'),
('00000000-0000-0000-0000-000000209b02', 'fv-ben@example.com', '{"name":"Ben", "role":"community_member", "consent_version":"v2"}'),
('00000000-0000-0000-0000-000000209b03', 'fv-cal@example.com', '{"name":"Cal", "role":"community_member", "consent_version":"v2"}'),
('00000000-0000-0000-0000-000000209b04', 'fv-dee@example.com', '{"name":"Dee", "role":"community_member", "consent_version":"v2"}'),
('00000000-0000-0000-0000-000000209b05', 'fv-eve@example.com', '{"name":"Eve", "role":"community_member", "consent_version":"v2"}'),
('00000000-0000-0000-0000-000000209b06', 'fv-fay@example.com', '{"name":"Fay", "role":"community_member", "consent_version":"v2"}'),
('00000000-0000-0000-0000-000000209a08', 'fv-reviewer@example.com', '{"name":"Visit Reviewer", "role":"community_member", "consent_version":"v2"}'),
('00000000-0000-0000-0000-000000209a09', 'fv-admin@example.com', '{"name":"Visit Admin", "role":"community_member", "consent_version":"v2"}');
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-000000209a08';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000209a09';

-- Pin Farm placed its own pin; Zip Farm has unlisted, has no phone or email,
-- and its address matched only the ZIP code; Street Farm's matched the street.
insert into public.farms (id, public_id, profile_id, farm_name, contact_person, contact_phone, contact_email,
  address_street, address_city, address_state, address_zip, setup_at, approval_status, listed_status) values
('00000000-0000-0000-0000-000000209f01', '00000000-0000-0000-0000-000000209e01', '00000000-0000-0000-0000-000000209a01', 'Pin Farm',
  'Pin Farmer', '555-0101', 'pin@farm.test', '1 Gate Road', 'Salinas', 'California', '93901', now(), true, true),
('00000000-0000-0000-0000-000000209f02', '00000000-0000-0000-0000-000000209e02', '00000000-0000-0000-0000-000000209a02', 'Zip Farm',
  'Zip Farmer', null, null, '2 Long Lane', 'Ames', 'Iowa', '50010', now(), true, false),
('00000000-0000-0000-0000-000000209f03', '00000000-0000-0000-0000-000000209e03', '00000000-0000-0000-0000-000000209a03', 'Street Farm',
  'Street Farmer', '555-0103', 'street@farm.test', '3 Main Street', 'Boise', 'Idaho', '83702', now(), true, true);
update public.farms set latitude = 36.661234, longitude = -121.604567, location_source = 'farm', location_precision = 'farm', located_at = now()
where id = '00000000-0000-0000-0000-000000209f01';
update public.farms set latitude = 42.030000, longitude = -93.630000, location_source = 'geocoded', location_precision = 'zip', located_at = now()
where id = '00000000-0000-0000-0000-000000209f02';
update public.farms set latitude = 43.615012, longitude = -116.201543, location_source = 'geocoded', location_precision = 'address', located_at = now()
where id = '00000000-0000-0000-0000-000000209f03';

-- Upcoming opportunities at each farm, one at Pin Farm that it cancels, and
-- two at Pin Farm that have ended. The opportunity rules refuse past starts,
-- so they're switched off for those; the whole test is rolled back.
insert into public.volunteer_opportunities (id, farm_id, title, capacity, start_at, end_at, token_amt) values
('00000000-0000-0000-0000-000000209c01', '00000000-0000-0000-0000-000000209f01', 'Planting', 5, now() + interval '7 days', now() + interval '7 days 3 hours', 10),
('00000000-0000-0000-0000-000000209c02', '00000000-0000-0000-0000-000000209f02', 'Fencing', 5, now() + interval '7 days', now() + interval '7 days 3 hours', 10),
('00000000-0000-0000-0000-000000209c03', '00000000-0000-0000-0000-000000209f03', 'Mulching', 5, now() + interval '7 days', now() + interval '7 days 3 hours', 10),
('00000000-0000-0000-0000-000000209c04', '00000000-0000-0000-0000-000000209f01', 'Rained out', 5, now() + interval '8 days', now() + interval '8 days 3 hours', 10);
alter table public.volunteer_opportunities disable trigger volunteer_opportunities_check;
insert into public.volunteer_opportunities (id, farm_id, title, capacity, start_at, end_at, token_amt) values
('00000000-0000-0000-0000-000000209c05', '00000000-0000-0000-0000-000000209f01', 'Harvest', 5, now() - interval '3 hours', now() - interval '1 hour', 10),
('00000000-0000-0000-0000-000000209c06', '00000000-0000-0000-0000-000000209f01', 'Weeding', 5, now() - interval '3 hours', now() - interval '1 hour', 10);
alter table public.volunteer_opportunities enable trigger volunteer_opportunities_check;

-- Ana is signed up at all three farms; Ben withdrew; Cal is signed up for the
-- one Pin Farm cancels; Dee completed Harvest and was credited; Eve is
-- waiting for Pin Farm to confirm Weeding; Fay has nothing.
insert into public.volunteer_signups (volunteer_opportunity_id, profile_id, status, cancelled_at) values
('00000000-0000-0000-0000-000000209c01', '00000000-0000-0000-0000-000000209b01', 'signed_up', null),
('00000000-0000-0000-0000-000000209c02', '00000000-0000-0000-0000-000000209b01', 'signed_up', null),
('00000000-0000-0000-0000-000000209c03', '00000000-0000-0000-0000-000000209b01', 'signed_up', null),
('00000000-0000-0000-0000-000000209c01', '00000000-0000-0000-0000-000000209b02', 'cancelled', now()),
('00000000-0000-0000-0000-000000209c04', '00000000-0000-0000-0000-000000209b03', 'signed_up', null),
('00000000-0000-0000-0000-000000209c06', '00000000-0000-0000-0000-000000209b05', 'signed_up', null);
insert into public.volunteer_signups (id, volunteer_opportunity_id, profile_id, status) values
('00000000-0000-0000-0000-000000209d01', '00000000-0000-0000-0000-000000209c05', '00000000-0000-0000-0000-000000209b04', 'complete');
insert into public.token_transactions (kind, profile_id, farm_id, volunteer_signup_id, amount) values
('credit', '00000000-0000-0000-0000-000000209b04', '00000000-0000-0000-0000-000000209f01', '00000000-0000-0000-0000-000000209d01', 10);
update public.volunteer_opportunities set cancelled_at = now(), status = 'not_accepting_volunteers'
where id = '00000000-0000-0000-0000-000000209c04';

insert into public.products (farm_id, public_id, name, category, token_value) values
('00000000-0000-0000-0000-000000209f01', '00000000-0000-0000-0000-000000209071', 'Eggs', 'eggs', 5);

set local role authenticated;

-- An open signup ---------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000209b01"}', true);
select results_eq(
  $$select * from public.farm_visit_details('00000000-0000-0000-0000-000000209e01')$$,
  $$values ('Pin Farm', 'Pin Farmer', '555-0101', 'pin@farm.test', '1 Gate Road', 'Salinas', 'California', '93901',
    36.661234::numeric, -121.604567::numeric)$$,
  'a member signed up at a farm sees its address, contact details, and its own pin'
);
select results_eq(
  $$select * from public.farm_visit_details('00000000-0000-0000-0000-000000209e02')$$,
  $$values ('Zip Farm', 'Zip Farmer', null::text, null::text, '2 Long Lane', 'Ames', 'Iowa', '50010', null::numeric, null::numeric)$$,
  'even once the farm has unlisted, and without a point that matched only the ZIP code'
);
select results_eq(
  $$select latitude, longitude from public.farm_visit_details('00000000-0000-0000-0000-000000209e03')$$,
  $$values (43.615012::numeric, -116.201543::numeric)$$,
  'a point that matched the street address is given'
);
select is_empty(
  $$select * from public.farm_visit_details('00000000-0000-0000-0000-000000209999')$$,
  'an unknown farm gives nothing'
);
select results_eq(
  $$select farm_public_id from public.my_volunteer_signups() order by farm_name$$,
  $$values ('00000000-0000-0000-0000-000000209e01'::uuid), ('00000000-0000-0000-0000-000000209e03'::uuid), ('00000000-0000-0000-0000-000000209e02'::uuid)$$,
  'My volunteering gives each signup''s farm public ID'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000209b05"}', true);
select is(
  (select farm_name from public.farm_visit_details('00000000-0000-0000-0000-000000209e01')),
  'Pin Farm',
  'a signup still waiting for the farm to confirm it stays open'
);

-- Signups that aren't open -------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000209b02"}', true);
select is_empty(
  $$select * from public.farm_visit_details('00000000-0000-0000-0000-000000209e01')$$,
  'a member who withdrew sees nothing'
);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000209b03"}', true);
select is_empty(
  $$select * from public.farm_visit_details('00000000-0000-0000-0000-000000209e01')$$,
  'nor does one whose opportunity the farm cancelled'
);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000209b04"}', true);
select is_empty(
  $$select * from public.farm_visit_details('00000000-0000-0000-0000-000000209e01')$$,
  'nor one whose signup the farm has decided'
);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000209b06"}', true);
select is_empty(
  $$select * from public.farm_visit_details('00000000-0000-0000-0000-000000209e01')$$,
  'nor a member with nothing at the farm'
);

-- A redemption waiting for pickup -------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000209b04"}', true);
select set_config('fv.exchange', (
  select exchange_id::text
  from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000209071', 1, 5, '00000000-0000-0000-0000-000000209900')
), true);
select is(
  (select address_street from public.farm_visit_details('00000000-0000-0000-0000-000000209e01')),
  '1 Gate Road',
  'a member with a redemption waiting for pickup sees the farm''s address'
);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000209a01"}', true);
select ok(
  (select public.mark_redemption_handed_over(current_setting('fv.exchange')::uuid)) is not null,
  'the farm hands it over'
);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000209b04"}', true);
select is_empty(
  $$select * from public.farm_visit_details('00000000-0000-0000-0000-000000209e01')$$,
  'and then the member sees nothing'
);

-- Other roles ---------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000209a01"}', true);
select is_empty(
  $$select * from public.farm_visit_details('00000000-0000-0000-0000-000000209e01')$$,
  'a farm gets nothing here, even its own'
);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000209a08"}', true);
select is_empty(
  $$select * from public.farm_visit_details('00000000-0000-0000-0000-000000209e01')$$,
  'nor does a reviewer'
);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000209a09"}', true);
select is_empty(
  $$select * from public.farm_visit_details('00000000-0000-0000-0000-000000209e01')$$,
  'nor an administrator, who has the farm''s page'
);

set local role anon;
select set_config('request.jwt.claims', '{}', true);
select throws_ok(
  $$select * from public.farm_visit_details('00000000-0000-0000-0000-000000209e01')$$,
  '42501', null,
  'and someone signed out can''t call it'
);

select * from finish();
rollback;
