-- Volunteer opportunities (admin and volunteering plan entry 4.1): who posts
-- and reads them, the posting rules, the locks while anyone is signed up, and
-- deleting only what nobody ever signed up for.
begin;
create extension if not exists pgtap with schema extensions;
select plan(53);

insert into auth.users(id, email, raw_user_meta_data) values
('00000000-0000-0000-0000-000000177a01', 'vo-approved@example.com', '{"name":"Approved", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000177a02', 'vo-waiting@example.com', '{"name":"Waiting", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000177a03', 'vo-other@example.com', '{"name":"Other", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000177a04', 'vo-member@example.com', '{"name":"Member", "role":"community_member", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000177a05', 'vo-member2@example.com', '{"name":"Member Two", "role":"community_member", "consent_version":"v1"}');

insert into public.farms (id, profile_id, farm_name, address_street, address_city, address_state, address_zip, setup_at, approval_status) values
('00000000-0000-0000-0000-000000177f01', '00000000-0000-0000-0000-000000177a01', 'Approved Farm', '1 Road', 'Salinas', 'California', '93901', now(), true),
('00000000-0000-0000-0000-000000177f02', '00000000-0000-0000-0000-000000177a02', 'Waiting Farm', '2 Road', 'Ames', 'Iowa', '50010', now(), false),
('00000000-0000-0000-0000-000000177f03', '00000000-0000-0000-0000-000000177a03', 'Other Farm', '3 Road', 'Austin', 'Texas', '73301', now(), true);

-- A helper that posts as the signed-in user, so the policies apply. Rolled
-- back with the rest of the test.
create function public.test_post_opportunity(p_farm uuid, p_title text default 'Garden workday', p_capacity integer default 2,
  p_start timestamptz default now() + interval '7 days', p_end timestamptz default now() + interval '7 days 3 hours',
  p_tokens integer default 25, p_features text[] default '{}')
returns void language sql as $$
  insert into public.volunteer_opportunities (farm_id, title, capacity, start_at, end_at, token_amt, accessibility_features)
  values (p_farm, p_title, p_capacity, p_start, p_end, p_tokens, p_features);
$$;
grant execute on function public.test_post_opportunity(uuid, text, integer, timestamptz, timestamptz, integer, text[]) to authenticated;

set local role authenticated;

-- Who can post.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000177a01"}', true);
select lives_ok($$select public.test_post_opportunity('00000000-0000-0000-0000-000000177f01', p_features => array['outdoor_terrain'])$$,
  'an approved farm posts an opportunity');
-- The opportunity most checks below change.
select set_config('vo.id', (select id::text from public.volunteer_opportunities), true);
select ok((select status = 'accepting_volunteers' and accessibility_features = array['outdoor_terrain'] and completion_requirements is null
  from public.volunteer_opportunities), 'it starts out accepting volunteers, with what was given');
select throws_ok($$select public.test_post_opportunity('00000000-0000-0000-0000-000000177f03')$$, '42501', null, 'a farm can''t post for another farm');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000177a02"}', true);
select throws_ok($$select public.test_post_opportunity('00000000-0000-0000-0000-000000177f02')$$, '42501', null, 'a farm waiting for approval can''t post');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000177a04"}', true);
select throws_ok($$select public.test_post_opportunity('00000000-0000-0000-0000-000000177f01')$$, '42501', null, 'a community member can''t post');
select is((select count(*)::integer from public.volunteer_opportunities), 0, 'a community member can''t read the table');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000177a03"}', true);
select is((select count(*)::integer from public.volunteer_opportunities), 0, 'another farm can''t read it');
update public.volunteer_opportunities set title = 'Taken over';
select is((select count(*)::integer from public.my_volunteer_opportunities()), 0, 'another farm''s own list is empty');

reset role;
select is((select title from public.volunteer_opportunities where id = current_setting('vo.id')::uuid), 'Garden workday',
  'another farm''s edit changes nothing');
set local role anon;
select throws_ok($$select * from public.volunteer_opportunities$$, '42501', null, 'signed out, the table can''t be read');
select throws_ok($$select * from public.my_volunteer_opportunities()$$, '42501', null, 'or the farm list called');
reset role;

-- The posting rules.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000177a01"}', true);
select throws_ok($$select public.test_post_opportunity('00000000-0000-0000-0000-000000177f01', p_title => '   ')$$, '23514', null, 'the title isn''t blank');
select throws_ok($$select public.test_post_opportunity('00000000-0000-0000-0000-000000177f01', p_title => repeat('x', 101))$$, '23514', null, 'the title is at most 100 characters');
select lives_ok($$select public.test_post_opportunity('00000000-0000-0000-0000-000000177f01', p_title => repeat('x', 100), p_capacity => 500)$$, 'a 100-character title and 500 spots are fine');
select throws_ok($$select public.test_post_opportunity('00000000-0000-0000-0000-000000177f01', p_capacity => 0)$$, '23514', null, 'capacity is at least 1');
select throws_ok($$select public.test_post_opportunity('00000000-0000-0000-0000-000000177f01', p_capacity => 501)$$, '23514', null, 'and at most 500');
select throws_ok($$select public.test_post_opportunity('00000000-0000-0000-0000-000000177f01', p_capacity => null)$$, '23502', null, 'capacity is required');
select throws_ok($$select public.test_post_opportunity('00000000-0000-0000-0000-000000177f01', p_end => now() + interval '6 days')$$, '23514', null, 'the end is after the start');
select throws_ok($$select public.test_post_opportunity('00000000-0000-0000-0000-000000177f01', p_start => now() - interval '1 hour')$$, '22023', null, 'the start is in the future');
select throws_ok($$select public.test_post_opportunity('00000000-0000-0000-0000-000000177f01', p_tokens => -1)$$, '23514', null, 'the token amount isn''t negative');
select lives_ok($$select public.test_post_opportunity('00000000-0000-0000-0000-000000177f01', p_tokens => 0)$$, 'zero tokens is fine');
select throws_ok($$select public.test_post_opportunity('00000000-0000-0000-0000-000000177f01', p_features => array['pets_welcome'])$$, '23514', null, 'accessibility choices come from the fixed list');
select throws_ok($$update public.volunteer_opportunities set description = repeat('x', 1001)$$, '23514', null, 'long text is at most 1,000 characters');
select throws_ok($$update public.volunteer_opportunities set farm_id = '00000000-0000-0000-0000-000000177f03'$$, '42501', null, 'an opportunity can''t move to another farm');
select throws_ok($$update public.volunteer_opportunities set status = 'ended'$$, '22P02', null, 'ended isn''t a stored state');

-- Editing with nobody signed up: everything can change.
select lives_ok($$update public.volunteer_opportunities set token_amt = 30, start_at = now() + interval '8 days',
  end_at = now() + interval '8 days 2 hours', completion_requirements = 'Plant one row' where id = current_setting('vo.id')::uuid$$,
  'with nobody signed up, the terms and schedule can change');
select throws_ok($$update public.volunteer_opportunities set start_at = now() - interval '1 day' where id = current_setting('vo.id')::uuid$$,
  '22023', null, 'but not to a start in the past');
select lives_ok($$update public.volunteer_opportunities set status = 'not_accepting_volunteers' where id = current_setting('vo.id')::uuid$$, 'the farm stops accepting volunteers');
select lives_ok($$update public.volunteer_opportunities set status = 'accepting_volunteers' where id = current_setting('vo.id')::uuid$$, 'and starts again');

-- Someone signs up (entry 5.1's function will do this; the database does it here).
reset role;
insert into public.volunteer_signups (volunteer_opportunity_id, profile_id) select id, '00000000-0000-0000-0000-000000177a04' from public.volunteer_opportunities where id = current_setting('vo.id')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000177a01"}', true);

select throws_ok($$update public.volunteer_opportunities set token_amt = 40 where id = current_setting('vo.id')::uuid$$, '55000', null, 'with a signup, the token amount is locked');
select throws_ok($$update public.volunteer_opportunities set end_at = end_at + interval '1 hour' where id = current_setting('vo.id')::uuid$$, '55000', null, 'so are the date and times');
select throws_ok($$update public.volunteer_opportunities set completion_requirements = 'Plant two rows' where id = current_setting('vo.id')::uuid$$, '55000', null, 'and the completion requirements');
select lives_ok($$update public.volunteer_opportunities set title = 'Fall garden workday', description = 'Beds and seedlings.',
  safety_info = 'Closed shoes.', accessibility_features = array['wheelchair_accessible'], accessibility_info = 'Paved paths.',
  status = 'not_accepting_volunteers' where id = current_setting('vo.id')::uuid$$,
  'the title, description, safety, accessibility, and status stay editable');
select lives_ok($$update public.volunteer_opportunities set capacity = 3 where id = current_setting('vo.id')::uuid$$, 'capacity can go up');

reset role;
insert into public.volunteer_signups (volunteer_opportunity_id, profile_id, status) select id, '00000000-0000-0000-0000-000000177a05', 'complete' from public.volunteer_opportunities where id = current_setting('vo.id')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000177a01"}', true);
select lives_ok($$update public.volunteer_opportunities set capacity = 2 where id = current_setting('vo.id')::uuid$$, 'capacity can come down to the spots taken');
select throws_ok($$update public.volunteer_opportunities set capacity = 1 where id = current_setting('vo.id')::uuid$$, '55000', null, 'but not below, counting completed signups');

select is((select row(spots_taken, terms_locked, deletable)::text from public.my_volunteer_opportunities() where id = current_setting('vo.id')::uuid),
  '(2,t,f)', 'the farm''s list shows the spots taken, the lock, and that it can''t be deleted');
select throws_ok($$delete from public.volunteer_opportunities where id = current_setting('vo.id')::uuid$$, '55000', null, 'an opportunity with signups can''t be deleted');

-- Everyone leaves: a withdrawal is kept as cancelled, and a completed signup
-- here is reset only for the test.
reset role;
-- A decided signup is final (iteration plan 3C), so its check is switched
-- off while everyone is made to withdraw.
alter table public.volunteer_signups disable trigger volunteer_signups_check;
update public.volunteer_signups set status = 'cancelled', cancelled_at = now(), decided_at = null where volunteer_opportunity_id = current_setting('vo.id')::uuid;
alter table public.volunteer_signups enable trigger volunteer_signups_check;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000177a01"}', true);
select lives_ok($$update public.volunteer_opportunities set token_amt = 40, capacity = 1 where id = current_setting('vo.id')::uuid$$, 'once everyone withdraws, the locks lift');
select is((select row(spots_taken, terms_locked, deletable)::text from public.my_volunteer_opportunities() where id = current_setting('vo.id')::uuid),
  '(0,f,f)', 'nobody is signed up, but it was signed up for once');
select throws_ok($$delete from public.volunteer_opportunities where id = current_setting('vo.id')::uuid$$, '55000', null, 'so it still can''t be deleted');

-- Deleting one nobody signed up for.
select lives_ok($$delete from public.volunteer_opportunities where token_amt = 0$$, 'an opportunity nobody signed up for can be deleted');
select is((select count(*)::integer from public.volunteer_opportunities where token_amt = 0), 0, 'and it''s gone');

-- The farm's list: latest start first, a page at a time.
select is((select count(*)::integer from public.my_volunteer_opportunities()), 2, 'the farm lists its own opportunities');
select ok((select bool_and(deletable) from public.my_volunteer_opportunities() where id <> current_setting('vo.id')::uuid), 'the other can be deleted');
select is((select title from public.my_volunteer_opportunities(1)), 'Fall garden workday', 'the latest start comes first');
select is((select count(*)::integer from public.my_volunteer_opportunities(10,
    (select start_at from public.volunteer_opportunities where id = current_setting('vo.id')::uuid), current_setting('vo.id')::uuid)), 1,
  'the next page starts after the given row');
select throws_ok($$select * from public.my_volunteer_opportunities(10, now(), null)$$, '22023', null, 'a cursor needs both parts');

-- A farm doesn't read signups directly; members read only their own (entry 5.1).
select is((select count(*)::integer from public.volunteer_signups), 0, 'the farm can''t read its opportunities'' signups directly');

-- Deleting a farm takes its opportunities and their signups with it, even
-- ones people signed up for (decided 2026-11-16).
reset role;
select lives_ok($$delete from auth.users where id = '00000000-0000-0000-0000-000000177a01'$$,
  'a farm whose opportunities had signups can be deleted with its account');
select is((select count(*)::integer from public.volunteer_opportunities where farm_id = '00000000-0000-0000-0000-000000177f01'), 0,
  'its opportunities go with it');
select is((select count(*)::integer from public.volunteer_signups where volunteer_opportunity_id = current_setting('vo.id')::uuid), 0,
  'and so do their signups');
select is((select count(*)::integer from public.profiles where id in ('00000000-0000-0000-0000-000000177a04', '00000000-0000-0000-0000-000000177a05')), 2,
  'the members who signed up stay');

select * from finish();
rollback;
