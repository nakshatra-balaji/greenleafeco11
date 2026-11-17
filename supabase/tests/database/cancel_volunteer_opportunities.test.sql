-- Cancelling an opportunity that has signups (admin and volunteering plan
-- entry 4.3; decisions 2026-11-17): who can cancel, before the start only,
-- the optional reason, repeating it, that it's final, that its signups are
-- kept and shown as cancelled by the farm, and that nothing can be joined,
-- withdrawn, marked, or credited after it.
begin;
create extension if not exists pgtap with schema extensions;
select plan(38);

insert into auth.users(id, email, raw_user_meta_data) values
('00000000-0000-0000-0000-000000190a01', 'cv-farm@example.com', '{"name":"Cancelling Farmer", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000190a02', 'cv-other@example.com', '{"name":"Other Farmer", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000190a03', 'cv-waiting@example.com', '{"name":"Waiting Farmer", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000190b01', 'cv-ana@example.com', '{"name":"Ana Volunteer", "role":"community_member", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000190b02', 'cv-ben@example.com', '{"name":"Ben Volunteer", "role":"community_member", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000190b03', 'cv-cal@example.com', '{"name":"Cal Volunteer", "role":"community_member", "consent_version":"v1"}');

insert into public.farms (id, profile_id, farm_name, address_street, address_city, address_state, address_zip, setup_at, approval_status, listed_status) values
('00000000-0000-0000-0000-000000190f01', '00000000-0000-0000-0000-000000190a01', 'Cancelling Farm', '1 Road', 'Salinas', 'California', '93901', now(), true, true),
('00000000-0000-0000-0000-000000190f02', '00000000-0000-0000-0000-000000190a02', 'Other Farm', '2 Road', 'Ames', 'Iowa', '50010', now(), true, true),
('00000000-0000-0000-0000-000000190f03', '00000000-0000-0000-0000-000000190a03', 'Waiting Farm', '3 Road', 'Provo', 'Utah', '84601', now(), false, false);

insert into public.volunteer_opportunities (id, farm_id, title, capacity, start_at, end_at, token_amt) values
('00000000-0000-0000-0000-000000190c01', '00000000-0000-0000-0000-000000190f01', 'Signed up', 5, now() + interval '7 days', now() + interval '7 days 3 hours', 25),
('00000000-0000-0000-0000-000000190c02', '00000000-0000-0000-0000-000000190f01', 'Nobody yet', 5, now() + interval '8 days', now() + interval '8 days 3 hours', 10),
('00000000-0000-0000-0000-000000190c04', '00000000-0000-0000-0000-000000190f03', 'Not approved', 5, now() + interval '9 days', now() + interval '9 days 3 hours', 10);

-- One that has already started: the posting rule refuses a past start, so
-- it's switched off for this insert only. The whole test is rolled back.
alter table public.volunteer_opportunities disable trigger volunteer_opportunities_check;
insert into public.volunteer_opportunities (id, farm_id, title, capacity, start_at, end_at, token_amt) values
('00000000-0000-0000-0000-000000190c03', '00000000-0000-0000-0000-000000190f01', 'Under way', 5, now() - interval '1 hour', now() + interval '2 hours', 10);
alter table public.volunteer_opportunities enable trigger volunteer_opportunities_check;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000190b01"}', true);
select set_config('cv.ana', (public.join_volunteer_opportunity('00000000-0000-0000-0000-000000190c01', 1)).id::text, true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000190b02"}', true);
select set_config('cv.ben', (public.join_volunteer_opportunity('00000000-0000-0000-0000-000000190c01', 1)).id::text, true);
select public.withdraw_volunteer_signup(current_setting('cv.ben')::uuid);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000190b03"}', true);
select ok((select (f ->> 'volunteers_needed')::boolean from jsonb_array_elements(public.list_public_farms() -> 'farms') f
  where f ->> 'farm_name' = 'Cancelling Farm'), 'before cancelling, the farm needs volunteers');

-- Who can cancel.
select throws_ok($$select public.cancel_volunteer_opportunity('00000000-0000-0000-0000-000000190c01')$$, '42501', null,
  'a community member can''t cancel');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000190a02"}', true);
select throws_ok($$select public.cancel_volunteer_opportunity('00000000-0000-0000-0000-000000190c01')$$, '42501', null,
  'nor can another farm');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000190a03"}', true);
select throws_ok($$select public.cancel_volunteer_opportunity('00000000-0000-0000-0000-000000190c04')$$, '42501', null,
  'nor a farm that isn''t approved, even its own');
reset role;
set local role anon;
select throws_ok($$select public.cancel_volunteer_opportunity('00000000-0000-0000-0000-000000190c01')$$, '42501', null,
  'signed out, cancelling is refused');
reset role;
select is((select cancelled_at from public.volunteer_opportunities where id = '00000000-0000-0000-0000-000000190c01'), null,
  'so it''s still open');

-- The owning farm cancels before the start, with an optional reason.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000190a01"}', true);
select throws_ok(format($$select public.cancel_volunteer_opportunity('00000000-0000-0000-0000-000000190c01', %L)$$, repeat('x', 501)),
  '22023', null, 'a reason over 500 characters is refused');
select throws_ok($$select public.cancel_volunteer_opportunity('00000000-0000-0000-0000-000000190c03')$$, '55000', null,
  'one that has started can''t be cancelled');
select ok((select cancelled_at is not null and cancelled_reason = 'Rain all week.' and status = 'not_accepting_volunteers'
  from public.cancel_volunteer_opportunity('00000000-0000-0000-0000-000000190c01', '  Rain all week.  ')),
  'the farm cancels it, with the reason trimmed, and it stops accepting volunteers');
select set_config('cv.at', (select cancelled_at::text from public.volunteer_opportunities where id = '00000000-0000-0000-0000-000000190c01'), true);
select ok((select cancelled_at = current_setting('cv.at')::timestamptz and cancelled_reason = 'Rain all week.'
  from public.cancel_volunteer_opportunity('00000000-0000-0000-0000-000000190c01', 'Something else')),
  'cancelling again changes nothing, whatever the reason');
select ok((select cancelled_at is not null and cancelled_reason is null
  from public.cancel_volunteer_opportunity('00000000-0000-0000-0000-000000190c02', '   ')),
  'the reason is optional, and a blank one is none');

-- It's final.
select throws_ok($$update public.volunteer_opportunities set title = 'Back on' where id = '00000000-0000-0000-0000-000000190c01'$$,
  '55000', null, 'a cancelled opportunity can''t be edited');
select throws_ok($$update public.volunteer_opportunities set status = 'accepting_volunteers' where id = '00000000-0000-0000-0000-000000190c01'$$,
  '55000', null, 'or reopened');
select throws_ok($$update public.volunteer_opportunities set cancelled_at = null where id = '00000000-0000-0000-0000-000000190c01'$$,
  '42501', null, 'the farm can''t write the cancellation columns itself');
select throws_ok($$delete from public.volunteer_opportunities where id = '00000000-0000-0000-0000-000000190c01'$$,
  '55000', null, 'one that people signed up for still can''t be deleted');
select lives_ok($$delete from public.volunteer_opportunities where id = '00000000-0000-0000-0000-000000190c02'$$,
  'one nobody signed up for still can');
reset role;
select throws_ok($$update public.volunteer_opportunities set cancelled_at = null, cancelled_reason = null where id = '00000000-0000-0000-0000-000000190c01'$$,
  '55000', null, 'and even outside the app, a cancellation isn''t undone');
select throws_ok($$update public.volunteer_opportunities set cancelled_at = now(), status = 'not_accepting_volunteers' where id = '00000000-0000-0000-0000-000000190c03'$$,
  '55000', null, 'nor is one that has started cancelled');
select throws_ok($$insert into public.volunteer_opportunities (farm_id, title, capacity, start_at, end_at, token_amt, cancelled_at)
  values ('00000000-0000-0000-0000-000000190f01', 'Open but cancelled', 5, now() + interval '1 day', now() + interval '1 day 1 hour', 5, now())$$,
  '23514', null, 'a cancelled opportunity can''t be accepting volunteers');
select throws_ok($$insert into public.volunteer_opportunities (farm_id, title, capacity, start_at, end_at, token_amt, status, cancelled_reason)
  values ('00000000-0000-0000-0000-000000190f01', 'Reason only', 5, now() + interval '1 day', now() + interval '1 day 1 hour', 5, 'not_accepting_volunteers', 'Why')$$,
  '23514', null, 'and a reason needs a cancellation');

-- Its signups are kept, and nothing else can happen to them.
select is((select string_agg(status::text, ', ' order by status) from public.volunteer_signups
  where volunteer_opportunity_id = '00000000-0000-0000-0000-000000190c01'), 'signed_up, cancelled',
  'the signups are kept as they were');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000190b03"}', true);
select throws_ok($$select public.join_volunteer_opportunity('00000000-0000-0000-0000-000000190c01', 1)$$, '55000', null,
  'nobody can join it');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000190b02"}', true);
select throws_ok($$select public.join_volunteer_opportunity('00000000-0000-0000-0000-000000190c01', 1)$$, '55000', null,
  'including someone who withdrew earlier');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000190b01"}', true);
select throws_ok($$select public.withdraw_volunteer_signup(current_setting('cv.ana')::uuid)$$, '55000', 'The farm cancelled this opportunity',
  'a volunteer can''t withdraw from it');

-- Shown as cancelled by the farm.
select ok((select opportunity_cancelled_at = current_setting('cv.at')::timestamptz and opportunity_cancelled_reason = 'Rain all week.'
  and status = 'signed_up' from public.my_volunteer_signups() where id = current_setting('cv.ana')::uuid),
  'My volunteering shows when the farm cancelled it, and why');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000190a01"}', true);
select ok((select cancelled_at = current_setting('cv.at')::timestamptz and cancelled_reason = 'Rain all week.'
  and spots_taken = 1 and terms_locked and not deletable
  from public.my_volunteer_opportunities() where id = '00000000-0000-0000-0000-000000190c01'),
  'the farm''s list shows it cancelled, with the reason and its spots');
select is((select cancelled_at from public.my_volunteer_opportunities() where id = '00000000-0000-0000-0000-000000190c03'), null,
  'and the others not cancelled');
select is((select count(*)::integer from public.opportunity_volunteers('00000000-0000-0000-0000-000000190c01')), 1,
  'the farm still sees who had signed up');

-- Gone from finding.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000190b03"}', true);
select is((select count(*)::integer from public.list_volunteer_opportunities() where id = '00000000-0000-0000-0000-000000190c01'), 0,
  'members no longer find it');
select ok(not (select (f ->> 'volunteers_needed')::boolean from jsonb_array_elements(public.list_public_farms() -> 'farms') f
  where f ->> 'farm_name' = 'Cancelling Farm'), 'and the farm no longer shows as needing volunteers');

-- Nobody is marked or credited, even once its start has passed.
reset role;
alter table public.volunteer_opportunities disable trigger volunteer_opportunities_check;
update public.volunteer_opportunities set start_at = now() - interval '4 hours', end_at = now() - interval '1 hour'
where id = '00000000-0000-0000-0000-000000190c01';
alter table public.volunteer_opportunities enable trigger volunteer_opportunities_check;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000190a01"}', true);
select throws_ok($$select public.verify_volunteer_completion(current_setting('cv.ana')::uuid, 'complete')$$, '55000',
  'This opportunity was cancelled, so volunteers can''t be marked', 'the farm can''t mark a volunteer complete');
select throws_ok($$select public.verify_volunteer_completion(current_setting('cv.ana')::uuid, 'incomplete', 'Rained out')$$, '55000', null,
  'or incomplete');
reset role;
select is((select count(*)::integer from public.token_transactions where volunteer_signup_id = current_setting('cv.ana')::uuid), 0,
  'so no tokens are credited');
select is((select status::text from public.volunteer_signups where id = current_setting('cv.ana')::uuid), 'signed_up',
  'and the signup is unchanged');

-- Marking on an opportunity that wasn't cancelled still works.
insert into public.volunteer_signups (id, volunteer_opportunity_id, profile_id) values
('00000000-0000-0000-0000-000000190d03', '00000000-0000-0000-0000-000000190c03', '00000000-0000-0000-0000-000000190b03');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000190a01"}', true);
select is((public.verify_volunteer_completion('00000000-0000-0000-0000-000000190d03', 'complete')).status::text, 'complete',
  'a volunteer on an opportunity that wasn''t cancelled is still marked complete');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000190b03"}', true);
select throws_ok($$select public.withdraw_volunteer_signup('00000000-0000-0000-0000-000000190d03')$$, '55000',
  'The farm has already marked this signup', 'and withdrawing keeps its other rules');
reset role;

-- The audit log records the cancellation against the farm.
select is((select count(*)::integer from audit.audit_log
  where table_name = 'volunteer_opportunities' and record_id = '00000000-0000-0000-0000-000000190c01' and action = 'update'
    and new_data ->> 'cancelled_reason' = 'Rain all week.' and old_data ->> 'cancelled_at' is null
    and profile_id = '00000000-0000-0000-0000-000000190a01'), 1, 'the audit log records who cancelled it, once');
insert into auth.users(id, email, raw_user_meta_data) values
('00000000-0000-0000-0000-000000190e01', 'cv-admin@example.com', '{"name":"Audit Admin", "role":"community_member", "consent_version":"v1"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000190e01';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000190e01"}', true);
select ok(exists (select 1 from public.admin_audit_events(p_types => array['volunteering'], p_limit => 101) e,
    jsonb_array_elements(e.changes) c, jsonb_array_elements(c -> 'fields') f
  where e.subject_id = '00000000-0000-0000-0000-000000190c01' and e.actor_id = '00000000-0000-0000-0000-000000190a01'
    and f ->> 'name' = 'cancelled_reason' and f ->> 'new' = 'Rain all week.'),
  'administrators read it as a volunteering event by the farm, with the reason');
reset role;

select * from finish();
rollback;
