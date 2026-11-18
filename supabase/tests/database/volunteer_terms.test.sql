-- Accepted terms versions and final decisions (admin and volunteering plan
-- entry 5.4; iteration plan 3B, 3C, and 3D; decisions 2026-11-17): which
-- changes make a version, versions kept unchanged, joining with the version
-- read, the version kept with the signup, who reads a version, the credit
-- from the accepted terms, and decisions recorded and final both ways.
begin;
create extension if not exists pgtap with schema extensions;
select plan(47);

insert into auth.users(id, email, raw_user_meta_data) values
('00000000-0000-0000-0000-000000194a01', 'vt-farm@example.com', '{"name":"Terms Farmer", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000194a02', 'vt-other@example.com', '{"name":"Other Farmer", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000194b01', 'vt-ana@example.com', '{"name":"Ana Volunteer", "role":"community_member", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000194b02', 'vt-ben@example.com', '{"name":"Ben Volunteer", "role":"community_member", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000194b03', 'vt-cal@example.com', '{"name":"Cal Volunteer", "role":"community_member", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000194e01', 'vt-admin@example.com', '{"name":"Terms Admin", "role":"community_member", "consent_version":"v1"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000194e01';

insert into public.farms (id, profile_id, farm_name, address_street, address_city, address_state, address_zip, setup_at, approval_status, listed_status) values
('00000000-0000-0000-0000-000000194f01', '00000000-0000-0000-0000-000000194a01', 'Terms Farm', '1 Road', 'Salinas', 'California', '93901', now(), true, true),
('00000000-0000-0000-0000-000000194f02', '00000000-0000-0000-0000-000000194a02', 'Other Farm', '2 Road', 'Ames', 'Iowa', '50010', now(), true, true);

-- Versions: posting makes 1, and only a term change makes the next. Posted
-- by SQL to fix its ID; the farm then edits it under its own policies.
insert into public.volunteer_opportunities (id, farm_id, title, capacity, start_at, end_at, token_amt, safety_info) values
('00000000-0000-0000-0000-000000194c01', '00000000-0000-0000-0000-000000194f01', 'Harvest', 3, now() + interval '7 days', now() + interval '7 days 3 hours', 20, 'Gloves provided.');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000194a01"}', true);
select is((select terms_version from public.my_volunteer_opportunities() where id = '00000000-0000-0000-0000-000000194c01'), 1,
  'posting makes terms version 1');
update public.volunteer_opportunities set title = 'Harvest day', description = 'Squash', capacity = 4
where id = '00000000-0000-0000-0000-000000194c01';
select is((select terms_version from public.my_volunteer_opportunities() where id = '00000000-0000-0000-0000-000000194c01'), 1,
  'the title, description, and capacity aren''t terms');
update public.volunteer_opportunities set safety_info = 'Gloves and water provided.' where id = '00000000-0000-0000-0000-000000194c01';
select is((select terms_version from public.my_volunteer_opportunities() where id = '00000000-0000-0000-0000-000000194c01'), 2,
  'changing the safety information makes version 2');
update public.volunteer_opportunities set accessibility_features = array['outdoor_terrain'] where id = '00000000-0000-0000-0000-000000194c01';
select is((select terms_version from public.my_volunteer_opportunities() where id = '00000000-0000-0000-0000-000000194c01'), 3,
  'and the accessibility choices make version 3');
select is((public.volunteer_opportunity_terms_version('00000000-0000-0000-0000-000000194c01', 1)).safety_info, 'Gloves provided.',
  'version 1 keeps the terms as they were');
select ok((select token_amt = 20 and safety_info = 'Gloves and water provided.' and accessibility_features = array['outdoor_terrain']
  from public.volunteer_opportunity_terms_version('00000000-0000-0000-0000-000000194c01', 3)), 'and version 3 has the current ones');
select throws_ok($$update public.volunteer_opportunities set terms_version = 9 where id = '00000000-0000-0000-0000-000000194c01'$$,
  '42501', null, 'the farm can''t set the version itself');
select throws_ok($$select * from public.volunteer_opportunity_terms$$, '42501', null, 'nor read the versions table directly');
reset role;
update public.volunteer_opportunities set terms_version = 9, title = 'Harvest day' where id = '00000000-0000-0000-0000-000000194c01';
select is((select terms_version from public.volunteer_opportunities where id = '00000000-0000-0000-0000-000000194c01'), 3,
  'even by SQL, the version follows the terms');
select throws_ok($$update public.volunteer_opportunity_terms set token_amt = 99 where volunteer_opportunity_id = '00000000-0000-0000-0000-000000194c01'$$,
  '55000', null, 'a version is never changed');
select throws_ok($$delete from public.volunteer_opportunity_terms where volunteer_opportunity_id = '00000000-0000-0000-0000-000000194c01'$$,
  '55000', null, 'or deleted on its own');

-- Joining with the version read.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000194b01"}', true);
select is((select terms_version from public.list_volunteer_opportunities() where id = '00000000-0000-0000-0000-000000194c01'), 3,
  'finding opportunities gives the current version');
select throws_ok($$select public.join_volunteer_opportunity('00000000-0000-0000-0000-000000194c01', null)$$, '22023', null,
  'joining needs a version');
select throws_ok($$select public.join_volunteer_opportunity('00000000-0000-0000-0000-000000194c01', 2)$$, 'GL002',
  'The terms have changed since you read them', 'joining with an older version is refused');
select is((select count(*)::integer from public.volunteer_signups), 0, 'and makes no signup');
select ok((select terms_version = 3 and terms_accepted_at is not null and status = 'signed_up'
  from public.join_volunteer_opportunity('00000000-0000-0000-0000-000000194c01', 3)), 'joining with the current version keeps it with the signup');
select set_config('vt.ana', (select id::text from public.volunteer_signups where profile_id = '00000000-0000-0000-0000-000000194b01'), true);
select is((public.join_volunteer_opportunity('00000000-0000-0000-0000-000000194c01', 1)).id, current_setting('vt.ana')::uuid,
  'joining again returns the same signup, whatever version is sent');
select ok((select terms_version = 3 and terms_accepted_at is not null and decided_at is null
  from public.my_volunteer_signups() where id = current_setting('vt.ana')::uuid), 'My volunteering gives the accepted version and when');
select is((public.volunteer_opportunity_terms_version('00000000-0000-0000-0000-000000194c01', 3)).safety_info, 'Gloves and water provided.',
  'the member reads the version they accepted');
select throws_ok($$select public.volunteer_opportunity_terms_version('00000000-0000-0000-0000-000000194c01', 1)$$, '42501', null,
  'but not another version');

-- A later change makes a new version; the signup keeps the one accepted.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000194a01"}', true);
update public.volunteer_opportunities set safety_info = 'Gloves, water, and hats provided.' where id = '00000000-0000-0000-0000-000000194c01';
select is((select terms_version from public.my_volunteer_opportunities() where id = '00000000-0000-0000-0000-000000194c01'), 4,
  'the farm changes the safety information while someone is signed up: version 4');
select is((select terms_version from public.opportunity_volunteers('00000000-0000-0000-0000-000000194c01') where name = 'Ana Volunteer'), 3,
  'the farm sees each volunteer''s accepted version, which stays 3');
select throws_ok($$update public.volunteer_opportunities set token_amt = 30 where id = '00000000-0000-0000-0000-000000194c01'$$,
  '55000', null, 'the token amount is still locked while anyone is signed up');
select is((public.volunteer_opportunity_terms_version('00000000-0000-0000-0000-000000194c01', 1)).safety_info, 'Gloves provided.',
  'the farm reads any of its versions');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000194a02"}', true);
select throws_ok($$select public.volunteer_opportunity_terms_version('00000000-0000-0000-0000-000000194c01', 1)$$, '42501', null,
  'another farm reads none');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000194b02"}', true);
select throws_ok($$select public.volunteer_opportunity_terms_version('00000000-0000-0000-0000-000000194c01', 3)$$, '42501', null,
  'nor does a member who hasn''t accepted it');
select ok((select terms_version = 4 from public.join_volunteer_opportunity('00000000-0000-0000-0000-000000194c01', 4)),
  'a second member joins with version 4');
select set_config('vt.ben', (public.join_volunteer_opportunity('00000000-0000-0000-0000-000000194c01', 4)).id::text, true);

-- Withdrawing and rejoining accepts the version current then.
select public.withdraw_volunteer_signup(current_setting('vt.ben')::uuid);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000194a01"}', true);
update public.volunteer_opportunities set accessibility_info = 'Uneven ground.' where id = '00000000-0000-0000-0000-000000194c01';
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000194b02"}', true);
select throws_ok($$select public.join_volunteer_opportunity('00000000-0000-0000-0000-000000194c01', 4)$$, 'GL002', null,
  'rejoining after the terms changed needs the new version');
select ok((select id = current_setting('vt.ben')::uuid and terms_version = 5 and status = 'signed_up'
  from public.join_volunteer_opportunity('00000000-0000-0000-0000-000000194c01', 5)), 'rejoining reuses the signup with the version accepted now');
reset role;
set local role anon;
select throws_ok($$select public.volunteer_opportunity_terms_version('00000000-0000-0000-0000-000000194c01', 1)$$, '42501', null,
  'signed out, no version can be read');
reset role;

-- The credit is the accepted version's amount (3D). The token amount is
-- locked while anyone is signed up, so it's changed by SQL here, with the
-- posting rules off, to show which amount counts. Its start is moved into
-- the past the same way.
alter table public.volunteer_opportunities disable trigger volunteer_opportunities_check;
update public.volunteer_opportunities set token_amt = 99, start_at = now() - interval '4 hours', end_at = now() - interval '1 hour'
where id = '00000000-0000-0000-0000-000000194c01';
alter table public.volunteer_opportunities enable trigger volunteer_opportunities_check;
select is((select terms_version from public.volunteer_opportunities where id = '00000000-0000-0000-0000-000000194c01'), 6,
  'which makes version 6');

-- Decisions: recorded, and final both ways (3C).
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000194a01"}', true);
select ok((select status = 'complete' and decided_at is not null and decided_by = '00000000-0000-0000-0000-000000194a01'
  from public.verify_volunteer_completion(current_setting('vt.ana')::uuid, 'complete')), 'marking complete records who decided and when');
reset role;
select is((select amount from public.token_transactions where volunteer_signup_id = current_setting('vt.ana')::uuid), 20,
  'the credit is the 20 tokens of the version Ana accepted, not the current 99');
select throws_ok($$insert into public.token_transactions (kind, profile_id, farm_id, volunteer_signup_id, amount)
  values ('credit', '00000000-0000-0000-0000-000000194b02', '00000000-0000-0000-0000-000000194f01', current_setting('vt.ben')::uuid, 99)$$,
  '23514', null, 'and even by SQL, a credit must match the accepted version');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000194a01"}', true);
select throws_ok($$select public.verify_volunteer_completion(current_setting('vt.ana')::uuid, 'incomplete', 'Left early')$$, '55000', null,
  'complete is final');
select ok((select status = 'incomplete' and reason_incomplete = 'Left early.' and decided_by = '00000000-0000-0000-0000-000000194a01'
  from public.verify_volunteer_completion(current_setting('vt.ben')::uuid, 'incomplete', 'Left early.')), 'marking incomplete records who decided too');
select ok((select status = 'incomplete' from public.verify_volunteer_completion(current_setting('vt.ben')::uuid, 'incomplete', 'Left early.')),
  'repeating the same decision changes nothing');
select throws_ok($$select public.verify_volunteer_completion(current_setting('vt.ben')::uuid, 'complete')$$, '55000',
  'This volunteer is already marked incomplete, and that''s final', 'incomplete is final: it can''t be changed to complete');
reset role;
select is((select count(*)::integer from public.token_transactions where volunteer_signup_id = current_setting('vt.ben')::uuid), 0,
  'so the incomplete signup is never credited');
select throws_ok($$update public.volunteer_signups set status = 'complete', reason_incomplete = null where id = current_setting('vt.ben')::uuid$$,
  '55000', 'The farm''s decision on this signup is final', 'even by SQL, a decision can''t be changed');
select throws_ok($$update public.volunteer_signups set decided_at = null where id = current_setting('vt.ana')::uuid$$,
  '55000', null, 'or its time cleared');
select set_config('request.jwt.claims', '', true);
insert into public.volunteer_signups (id, volunteer_opportunity_id, profile_id, status) values
('00000000-0000-0000-0000-000000194d03', '00000000-0000-0000-0000-000000194c01', '00000000-0000-0000-0000-000000194b03', 'complete');
select ok((select decided_at is not null and decided_by is null and terms_version = 6 and terms_accepted_at is not null
  from public.volunteer_signups where id = '00000000-0000-0000-0000-000000194d03'),
  'a decided signup made by SQL gets the current version and a decision time, with nobody as the decider');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000194b01"}', true);
select ok((select decided_at is not null and status = 'complete' from public.my_volunteer_signups() where id = current_setting('vt.ana')::uuid),
  'the member sees when the farm decided');

-- The audit log reads a version as part of its opportunity's event.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000194e01"}', true);
select ok(exists (select 1 from public.admin_audit_events(p_types => array['volunteering'], p_limit => 101) e,
    jsonb_array_elements(e.changes) c
  where e.subject_id = '00000000-0000-0000-0000-000000194c01' and e.actor_id = '00000000-0000-0000-0000-000000194a01'
    and c ->> 'table' = 'volunteer_opportunity_terms'), 'a version is part of its opportunity''s event');
select is((select count(*)::integer from public.admin_audit_events(p_types => array['tokens'], p_limit => 101) e
  where e.changes::text like '%volunteer_opportunity_terms%'), 0, 'never an event of its own');
reset role;

-- Deleting the opportunity deletes its versions.
insert into public.volunteer_opportunities (id, farm_id, title, capacity, start_at, end_at, token_amt) values
('00000000-0000-0000-0000-000000194c02', '00000000-0000-0000-0000-000000194f01', 'Nobody yet', 3, now() + interval '9 days', now() + interval '9 days 1 hour', 5);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000194a01"}', true);
select lives_ok($$delete from public.volunteer_opportunities where id = '00000000-0000-0000-0000-000000194c02'$$,
  'an opportunity nobody signed up for is deleted');
reset role;
select is((select count(*)::integer from public.volunteer_opportunity_terms where volunteer_opportunity_id = '00000000-0000-0000-0000-000000194c02'), 0,
  'and its versions go with it');

select * from finish();
rollback;
