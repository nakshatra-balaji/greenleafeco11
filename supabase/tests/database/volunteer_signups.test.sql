-- Joining and withdrawing (admin and volunteering plan entry 5.1): who can
-- join, capacity, retries, rejoining, withdrawing, who reads signups, and
-- deleting a member.
begin;
create extension if not exists pgtap with schema extensions;
select plan(43);

insert into auth.users(id, email, raw_user_meta_data) values
('00000000-0000-0000-0000-000000179a01', 'vs-farm@example.com', '{"name":"Listed Farmer", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000179a02', 'vs-unlisted@example.com', '{"name":"Unlisted Farmer", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000179b01', 'vs-ana@example.com', '{"name":"Ana Volunteer", "role":"community_member", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000179b02', 'vs-ben@example.com', '{"name":"Ben Volunteer", "role":"community_member", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000179b03', 'vs-cal@example.com', '{"name":"Cal Volunteer", "role":"community_member", "consent_version":"v1"}');

insert into public.farms (id, profile_id, farm_name, address_street, address_city, address_state, address_zip, setup_at, approval_status, listed_status) values
('00000000-0000-0000-0000-000000179f01', '00000000-0000-0000-0000-000000179a01', 'Listed Farm', '1 Road', 'Salinas', 'California', '93901', now(), true, true),
('00000000-0000-0000-0000-000000179f02', '00000000-0000-0000-0000-000000179a02', 'Unlisted Farm', '2 Road', 'Ames', 'Iowa', '50010', now(), true, false);

insert into public.volunteer_opportunities (id, farm_id, title, capacity, start_at, end_at, token_amt, status) values
('00000000-0000-0000-0000-000000179c01', '00000000-0000-0000-0000-000000179f01', 'Two spots', 2, now() + interval '7 days', now() + interval '7 days 3 hours', 25, 'accepting_volunteers'),
('00000000-0000-0000-0000-000000179c02', '00000000-0000-0000-0000-000000179f01', 'Stopped', 5, now() + interval '8 days', now() + interval '8 days 3 hours', 10, 'not_accepting_volunteers'),
('00000000-0000-0000-0000-000000179c03', '00000000-0000-0000-0000-000000179f02', 'Unlisted farm''s', 5, now() + interval '9 days', now() + interval '9 days 3 hours', 10, 'accepting_volunteers'),
('00000000-0000-0000-0000-000000179c06', '00000000-0000-0000-0000-000000179f01', 'Already marked', 5, now() + interval '10 days', now() + interval '10 days 3 hours', 10, 'accepting_volunteers');

-- One that has already started: 4.1's rule refuses a past start, so it's
-- switched off for this insert only. The whole test is rolled back.
alter table public.volunteer_opportunities disable trigger volunteer_opportunities_check;
insert into public.volunteer_opportunities (id, farm_id, title, capacity, start_at, end_at, token_amt) values
('00000000-0000-0000-0000-000000179c05', '00000000-0000-0000-0000-000000179f01', 'Under way', 5, now() - interval '1 hour', now() + interval '2 hours', 10);
alter table public.volunteer_opportunities enable trigger volunteer_opportunities_check;
insert into public.volunteer_signups (id, volunteer_opportunity_id, profile_id) values
('00000000-0000-0000-0000-000000179d05', '00000000-0000-0000-0000-000000179c05', '00000000-0000-0000-0000-000000179b01');
insert into public.volunteer_signups (id, volunteer_opportunity_id, profile_id, status, reason_incomplete) values
('00000000-0000-0000-0000-000000179d06', '00000000-0000-0000-0000-000000179c06', '00000000-0000-0000-0000-000000179b01', 'complete', null),
('00000000-0000-0000-0000-000000179d07', '00000000-0000-0000-0000-000000179c06', '00000000-0000-0000-0000-000000179b02', 'incomplete', 'Left early.');

set local role authenticated;

-- Joining, retries, and capacity.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179b01"}', true);
select is((public.join_volunteer_opportunity('00000000-0000-0000-0000-000000179c01', 1)).status, 'signed_up', 'a community member joins');
select set_config('vs.ana', (select id::text from public.volunteer_signups where volunteer_opportunity_id = '00000000-0000-0000-0000-000000179c01'), true);
select is((public.join_volunteer_opportunity('00000000-0000-0000-0000-000000179c01', 1)).id, current_setting('vs.ana')::uuid, 'joining again returns the same signup');
select is((select count(*)::integer from public.volunteer_signups where volunteer_opportunity_id = '00000000-0000-0000-0000-000000179c01'), 1, 'with no duplicate');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179b02"}', true);
select is((public.join_volunteer_opportunity('00000000-0000-0000-0000-000000179c01', 1)).status, 'signed_up', 'a second member takes the last spot');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179b03"}', true);
select throws_ok($$select public.join_volunteer_opportunity('00000000-0000-0000-0000-000000179c01', 1)$$, 'GL001', 'This opportunity is full',
  'a third is told it''s full');

-- Withdrawing reopens the spot, and the signup is kept.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179b01"}', true);
select ok((select status = 'cancelled' and cancelled_at is not null from public.withdraw_volunteer_signup(current_setting('vs.ana')::uuid)),
  'the member withdraws, kept as cancelled with the time');
select ok((select status = 'cancelled' from public.withdraw_volunteer_signup(current_setting('vs.ana')::uuid)), 'withdrawing again changes nothing');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179b03"}', true);
select is((public.join_volunteer_opportunity('00000000-0000-0000-0000-000000179c01', 1)).status, 'signed_up', 'the reopened spot can be taken at once');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179b01"}', true);
select throws_ok($$select public.join_volunteer_opportunity('00000000-0000-0000-0000-000000179c01', 1)$$, 'GL001', null,
  'rejoining needs room too');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179b02"}', true);
select public.withdraw_volunteer_signup(id) from public.volunteer_signups where volunteer_opportunity_id = '00000000-0000-0000-0000-000000179c01';
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179b01"}', true);
select ok((select id = current_setting('vs.ana')::uuid and status = 'signed_up' and cancelled_at is null
  from public.join_volunteer_opportunity('00000000-0000-0000-0000-000000179c01', 1)), 'rejoining with room reuses the signup, with the cancelled time cleared');
select is((select count(*)::integer from public.volunteer_signups where volunteer_opportunity_id = '00000000-0000-0000-0000-000000179c01'
  and profile_id = '00000000-0000-0000-0000-000000179b01'), 1, 'still one signup for the member');

-- Signups close.
select throws_ok($$select public.join_volunteer_opportunity('00000000-0000-0000-0000-000000179c02', 1)$$, '55000', null,
  'an opportunity that stopped accepting volunteers can''t be joined');
select throws_ok($$select public.withdraw_volunteer_signup('00000000-0000-0000-0000-000000179d05')$$, '55000', null,
  'once it has started, the member can''t withdraw');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179b03"}', true);
select throws_ok($$select public.join_volunteer_opportunity('00000000-0000-0000-0000-000000179c05', 1)$$, '55000', null,
  'and nobody new can join it');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179b01"}', true);
select throws_ok($$select public.join_volunteer_opportunity('00000000-0000-0000-0000-000000179c06', 1)$$, '55000', null,
  'a member the farm marked complete can''t join again');
select throws_ok($$select public.withdraw_volunteer_signup('00000000-0000-0000-0000-000000179d06')$$, '55000', null,
  'or withdraw');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179b02"}', true);
select throws_ok($$select public.join_volunteer_opportunity('00000000-0000-0000-0000-000000179c06', 1)$$, '55000', null,
  'nor can one marked incomplete');

-- Who can join.
select throws_ok($$select public.join_volunteer_opportunity('00000000-0000-0000-0000-000000179c03', 1)$$, '42501', null,
  'an unlisted farm''s opportunity can''t be joined');
select throws_ok($$select public.join_volunteer_opportunity('00000000-0000-0000-0000-000000000000', 1)$$, '42501', null,
  'nor an unknown one');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179a01"}', true);
select throws_ok($$select public.join_volunteer_opportunity('00000000-0000-0000-0000-000000179c01', 1)$$, '42501', null,
  'a farm can''t join');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179b03"}', true);
select throws_ok($$select public.withdraw_volunteer_signup(current_setting('vs.ana')::uuid)$$, '42501', null,
  'a member can''t withdraw someone else''s signup');
select is((select count(*)::integer from public.volunteer_signups where id = current_setting('vs.ana')::uuid), 0,
  'or even see it');
reset role;
select is((select status::text from public.volunteer_signups where id = current_setting('vs.ana')::uuid), 'signed_up', 'which is unchanged');
set local role anon;
select throws_ok($$select public.join_volunteer_opportunity('00000000-0000-0000-0000-000000179c01', 1)$$, '42501', null, 'signed out, joining is refused');
select throws_ok($$select * from public.volunteer_signups$$, '42501', null, 'and signups can''t be read');
reset role;

-- Who reads signups.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179b01"}', true);
select is((select count(*)::integer from public.volunteer_signups), 3, 'a member reads all their own signups');
select is((select count(*)::integer from public.volunteer_signups where profile_id <> '00000000-0000-0000-0000-000000179b01'), 0, 'and nobody else''s');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179a01"}', true);
select is((select count(*)::integer from public.volunteer_signups), 0, 'a farm can''t read signups directly');

-- My volunteering.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179b01"}', true);
select is((select count(*)::integer from public.my_volunteer_signups()), 3, 'My volunteering lists the member''s signups');
select is((select title from public.my_volunteer_signups(1)), 'Already marked', 'latest start first');
select ok((select farm_name = 'Listed Farm' and farm_city = 'Salinas' and farm_state = 'California' and farm_time_zone = 'America/Los_Angeles'
  and token_amt = 25 from public.my_volunteer_signups() where opportunity_id = '00000000-0000-0000-0000-000000179c01'),
  'each with the farm, its zone, and the tokens');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179b02"}', true);
select is((select count(*)::integer from public.my_volunteer_signups() where opportunity_id = '00000000-0000-0000-0000-000000179c01'), 0,
  'a withdrawn signup is left out');
select is((select status::text from public.my_volunteer_signups() where opportunity_id = '00000000-0000-0000-0000-000000179c06'), 'incomplete',
  'a signup marked incomplete is listed');
reset role;
update public.volunteer_opportunities set status = 'not_accepting_volunteers' where id = '00000000-0000-0000-0000-000000179c01';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179b01"}', true);
select is((select count(*)::integer from public.my_volunteer_signups() where opportunity_id = '00000000-0000-0000-0000-000000179c01'), 1,
  'an opportunity that stopped still shows for its volunteers');
select throws_ok($$select * from public.my_volunteer_signups(10, now(), null)$$, '22023', null, 'a cursor needs both parts');
select is((select count(*)::integer from public.my_volunteer_signups(10,
    (select start_at from public.my_volunteer_signups() where id = '00000000-0000-0000-0000-000000179d06'),
    '00000000-0000-0000-0000-000000179d06')), 2, 'the next page starts after the given row');

-- The farm's view of its volunteers.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179a01"}', true);
select is((select string_agg(name || ':' || status, ', ' order by signed_up_at, signup_id)
  from public.opportunity_volunteers('00000000-0000-0000-0000-000000179c06')),
  'Ana Volunteer:complete, Ben Volunteer:incomplete', 'the farm sees each volunteer''s name and status');
select is((select string_agg(name, ', ' order by name) from public.opportunity_volunteers('00000000-0000-0000-0000-000000179c01')),
  'Ana Volunteer, Cal Volunteer', 'volunteers who withdrew aren''t listed');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179a02"}', true);
select throws_ok($$select * from public.opportunity_volunteers('00000000-0000-0000-0000-000000179c01')$$, '42501', null,
  'another farm can''t see them');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179b01"}', true);
select throws_ok($$select * from public.opportunity_volunteers('00000000-0000-0000-0000-000000179c01')$$, '42501', null,
  'nor can a member');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000179a01"}', true);
select throws_ok($$update public.volunteer_opportunities set token_amt = 99 where id = '00000000-0000-0000-0000-000000179c01'$$, '55000', null,
  'with members signed up, the farm''s token amount stays locked');

-- Deleting a member deletes their signups (decided 2026-11-16).
reset role;
select lives_ok($$delete from auth.users where id = '00000000-0000-0000-0000-000000179b03'$$, 'a member with signups can be deleted');
select is((select count(*)::integer from public.volunteer_signups where profile_id = '00000000-0000-0000-0000-000000179b03'), 0,
  'their signups go with them');

select * from finish();
rollback;
