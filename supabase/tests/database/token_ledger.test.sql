-- The token ledger and confirming completion (admin and volunteering plan
-- entry 6.1): who marks signups, complete crediting once, incomplete and its
-- reason, who reads the ledger and balances, append-only, rows matching
-- their records, and deleting a farm or member.
begin;
create extension if not exists pgtap with schema extensions;
select plan(46);

insert into auth.users(id, email, raw_user_meta_data) values
('00000000-0000-0000-0000-000000182a01', 'tl-farm@example.com', '{"name":"Farmer", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000182a02', 'tl-other@example.com', '{"name":"Other Farmer", "role":"farm", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000182b01', 'tl-ana@example.com', '{"name":"Ana", "role":"community_member", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000182b02', 'tl-ben@example.com', '{"name":"Ben", "role":"community_member", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000182b03', 'tl-cal@example.com', '{"name":"Cal", "role":"community_member", "consent_version":"v1"}');

insert into public.farms (id, public_id, profile_id, farm_name, address_street, address_city, address_state, address_zip, setup_at, approval_status, listed_status) values
('00000000-0000-0000-0000-000000182f01', '00000000-0000-0000-0000-000000182e01', '00000000-0000-0000-0000-000000182a01', 'Ledger Farm', '1 Road', 'Salinas', 'California', '93901', now(), true, true),
('00000000-0000-0000-0000-000000182f02', '00000000-0000-0000-0000-000000182e02', '00000000-0000-0000-0000-000000182a02', 'Other Farm', '2 Road', 'Ames', 'Iowa', '50010', now(), true, true);

-- Opportunities that have started, and one that hasn't. 4.1's rule refuses a
-- past start, so it's switched off for these inserts only; the whole test is
-- rolled back.
alter table public.volunteer_opportunities disable trigger volunteer_opportunities_check;
insert into public.volunteer_opportunities (id, farm_id, title, capacity, start_at, end_at, token_amt) values
('00000000-0000-0000-0000-000000182c01', '00000000-0000-0000-0000-000000182f01', 'Harvest day', 5, now() - interval '3 hours', now() - interval '1 hour', 25),
('00000000-0000-0000-0000-000000182c03', '00000000-0000-0000-0000-000000182f01', 'Thank-you lunch', 5, now() - interval '2 hours', now() + interval '1 hour', 0),
('00000000-0000-0000-0000-000000182c04', '00000000-0000-0000-0000-000000182f02', 'Other farm day', 5, now() - interval '2 hours', now() - interval '1 hour', 40);
alter table public.volunteer_opportunities enable trigger volunteer_opportunities_check;
insert into public.volunteer_opportunities (id, farm_id, title, capacity, start_at, end_at, token_amt) values
('00000000-0000-0000-0000-000000182c02', '00000000-0000-0000-0000-000000182f01', 'Next week', 5, now() + interval '7 days', now() + interval '7 days 2 hours', 10);

insert into public.volunteer_signups (id, volunteer_opportunity_id, profile_id, status, cancelled_at) values
('00000000-0000-0000-0000-000000182d01', '00000000-0000-0000-0000-000000182c01', '00000000-0000-0000-0000-000000182b01', 'signed_up', null),
('00000000-0000-0000-0000-000000182d02', '00000000-0000-0000-0000-000000182c01', '00000000-0000-0000-0000-000000182b02', 'signed_up', null),
('00000000-0000-0000-0000-000000182d03', '00000000-0000-0000-0000-000000182c01', '00000000-0000-0000-0000-000000182b03', 'cancelled', now()),
('00000000-0000-0000-0000-000000182d04', '00000000-0000-0000-0000-000000182c02', '00000000-0000-0000-0000-000000182b01', 'signed_up', null),
('00000000-0000-0000-0000-000000182d05', '00000000-0000-0000-0000-000000182c03', '00000000-0000-0000-0000-000000182b01', 'signed_up', null),
('00000000-0000-0000-0000-000000182d06', '00000000-0000-0000-0000-000000182c04', '00000000-0000-0000-0000-000000182b02', 'signed_up', null);

set local role authenticated;

-- Who marks signups.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000182a02"}', true);
select throws_ok($$select public.verify_volunteer_completion('00000000-0000-0000-0000-000000182d01', 'complete')$$, '42501', null,
  'another farm can''t mark a signup');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000182b01"}', true);
select throws_ok($$select public.verify_volunteer_completion('00000000-0000-0000-0000-000000182d01', 'complete')$$, '42501', null,
  'nor can the volunteer');

-- When, and with what.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000182a01"}', true);
select throws_ok($$select public.verify_volunteer_completion('00000000-0000-0000-0000-000000182d04', 'complete')$$, '55000', null,
  'nobody is marked before the opportunity starts');
select throws_ok($$select public.verify_volunteer_completion('00000000-0000-0000-0000-000000182d03', 'complete')$$, '55000', null,
  'a volunteer who withdrew can''t be marked');
select throws_ok($$select public.verify_volunteer_completion('00000000-0000-0000-0000-000000182d01', 'cancelled')$$, '22023', null,
  'the outcome is complete or incomplete');
select throws_ok($$select public.verify_volunteer_completion('00000000-0000-0000-0000-000000182d02', 'incomplete', '   ')$$, '22023', null,
  'incomplete needs a reason');
select throws_ok($$select public.verify_volunteer_completion('00000000-0000-0000-0000-000000182d02', 'incomplete', repeat('x', 501))$$, '22023', null,
  'of at most 500 characters');
select throws_ok($$select public.verify_volunteer_completion('00000000-0000-0000-0000-000000000000', 'complete')$$, '42501', null,
  'an unknown signup is refused');

-- Complete credits once, in the farm's tokens, for the opportunity's amount.
select is((public.verify_volunteer_completion('00000000-0000-0000-0000-000000182d01', 'complete')).status, 'complete',
  'the farm marks a volunteer complete');
reset role;
select is((select row(kind, profile_id, farm_id, amount)::text from public.token_transactions where volunteer_signup_id = '00000000-0000-0000-0000-000000182d01'),
  '(credit,00000000-0000-0000-0000-000000182b01,00000000-0000-0000-0000-000000182f01,25)',
  'which credits the volunteer 25 of the farm''s tokens');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000182a01"}', true);
select is((public.verify_volunteer_completion('00000000-0000-0000-0000-000000182d01', 'complete')).status, 'complete', 'completing again changes nothing');
reset role;
select is((select count(*)::integer from public.token_transactions where volunteer_signup_id = '00000000-0000-0000-0000-000000182d01'), 1,
  'and credits nothing more');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000182a01"}', true);
select throws_ok($$select public.verify_volunteer_completion('00000000-0000-0000-0000-000000182d01', 'incomplete', 'Changed my mind')$$, '55000', null,
  'complete is final');

-- Incomplete and its reason. It's final too (iteration plan 3C, decided
-- 2026-11-17): it can no longer be changed to complete.
select is((select status::text || ':' || reason_incomplete from public.verify_volunteer_completion('00000000-0000-0000-0000-000000182d02', 'incomplete', '  Left before the work started.  ')),
  'incomplete:Left before the work started.', 'the farm marks a volunteer incomplete, with a trimmed reason');
reset role;
select is((select count(*)::integer from public.token_transactions where volunteer_signup_id = '00000000-0000-0000-0000-000000182d02'), 0, 'which credits nothing');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000182a01"}', true);
select is((public.verify_volunteer_completion('00000000-0000-0000-0000-000000182d02', 'incomplete', 'Left before the work started.')).status, 'incomplete',
  'repeating it with the same reason changes nothing');
select throws_ok($$select public.verify_volunteer_completion('00000000-0000-0000-0000-000000182d02', 'incomplete', 'Another reason')$$, '55000', null,
  'a different reason is refused');
select throws_ok($$select public.verify_volunteer_completion('00000000-0000-0000-0000-000000182d02', 'complete')$$, '55000',
  'This volunteer is already marked incomplete, and that''s final', 'incomplete is final too: it can''t be changed to complete');
reset role;
select is((select count(*)::integer from public.token_transactions where volunteer_signup_id = '00000000-0000-0000-0000-000000182d02'), 0,
  'so it never credits');

-- A zero-token opportunity still gets its credit.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000182a01"}', true);
select public.verify_volunteer_completion('00000000-0000-0000-0000-000000182d05', 'complete');
reset role;
select is((select amount from public.token_transactions where volunteer_signup_id = '00000000-0000-0000-0000-000000182d05'), 0,
  'completing a zero-token opportunity records a credit of 0');
-- Ben, for the other farm, so balances are per farm.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000182a02"}', true);
select public.verify_volunteer_completion('00000000-0000-0000-0000-000000182d06', 'complete');

-- Who reads the ledger and balances.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000182b01"}', true);
select is((select count(*)::integer from public.token_transactions), 2, 'a member reads their own ledger rows');
select is((select count(*)::integer from public.token_transactions where profile_id <> '00000000-0000-0000-0000-000000182b01'), 0, 'and nobody else''s');
select is((select token_balance from public.profile_token_balances where farm_id = '00000000-0000-0000-0000-000000182f01'), 25,
  'their balance at the farm is the sum of their rows');
select is((select count(*)::integer from public.profile_token_balances), 1, 'and they see only their own balances');
select is((select string_agg(farm_name || ' ' || token_balance, ', ') from public.my_token_balances()), 'Ledger Farm 25',
  'the Wallet''s cards give the farm and the balance');
select is((select string_agg(coalesce(opportunity_title, '?') || ' ' || amount, ', ' order by opportunity_title) from public.my_token_history()),
  'Harvest day 25, Thank-you lunch 0', 'the history gives each credit with its opportunity');
select is((select tokens_earned from public.my_volunteer_signups() where id = '00000000-0000-0000-0000-000000182d01'), 25,
  'My volunteering shows the tokens earned');
select is((select tokens_earned from public.my_volunteer_signups() where id = '00000000-0000-0000-0000-000000182d04'), null,
  'and none before completion');
select throws_ok($$select * from public.my_token_history(10, now(), null)$$, '22023', null, 'a history cursor needs both parts');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000182b02"}', true);
select is((select string_agg(farm_name || ' ' || token_balance, ', ' order by farm_name) from public.my_token_balances()),
  'Other Farm 40', 'tokens are kept per farm, and the incomplete signup earned none');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000182a01"}', true);
select is((select count(*)::integer from public.token_transactions), 0, 'a farm reads no ledger rows, not even its own tokens''');
select is((select count(*)::integer from public.profile_token_balances), 0, 'and no balances');
select throws_ok($$insert into public.token_transactions (kind, profile_id, farm_id, volunteer_signup_id, amount)
  values ('credit', '00000000-0000-0000-0000-000000182b03', '00000000-0000-0000-0000-000000182f01', '00000000-0000-0000-0000-000000182d03', 100)$$,
  '42501', null, 'nobody writes the ledger directly');
reset role;
set local role anon;
select throws_ok($$select * from public.token_transactions$$, '42501', null, 'signed out, the ledger can''t be read');
select throws_ok($$select * from public.profile_token_balances$$, '42501', null, 'nor the balances');
reset role;

-- Append-only, and matching its records, even for the database itself.
select throws_ok($$update public.token_transactions set amount = 1000 where volunteer_signup_id = '00000000-0000-0000-0000-000000182d01'$$,
  '55000', null, 'a ledger row is never changed');
select throws_ok($$delete from public.token_transactions where volunteer_signup_id = '00000000-0000-0000-0000-000000182d01'$$,
  '55000', null, 'or deleted on its own');
select throws_ok($$insert into public.token_transactions (kind, profile_id, farm_id, volunteer_signup_id, amount)
  values ('credit', '00000000-0000-0000-0000-000000182b03', '00000000-0000-0000-0000-000000182f02', '00000000-0000-0000-0000-000000182d03', 25)$$,
  '23514', null, 'a credit in another farm''s tokens is refused');
select throws_ok($$insert into public.token_transactions (kind, profile_id, farm_id, volunteer_signup_id, amount)
  values ('credit', '00000000-0000-0000-0000-000000182b03', '00000000-0000-0000-0000-000000182f01', '00000000-0000-0000-0000-000000182d03', 99)$$,
  '23514', null, 'so is one for a different amount than the opportunity''s');
select throws_ok($$insert into public.token_transactions (kind, profile_id, farm_id, volunteer_signup_id, amount)
  values ('credit', '00000000-0000-0000-0000-000000182b01', '00000000-0000-0000-0000-000000182f01', '00000000-0000-0000-0000-000000182d03', 25)$$,
  '23514', null, 'or for a different member than the signup''s');
select throws_ok($$insert into public.token_transactions (kind, profile_id, farm_id, volunteer_signup_id, amount, quantity)
  values ('credit', '00000000-0000-0000-0000-000000182b03', '00000000-0000-0000-0000-000000182f01', '00000000-0000-0000-0000-000000182d03', 25, 2)$$,
  '23514', null, 'a credit can''t carry an exchange''s columns');
select throws_ok($$update public.volunteer_signups set status = 'incomplete' where id = '00000000-0000-0000-0000-000000182d04'$$,
  '23514', null, 'an incomplete signup always has a reason');

-- Deleting a member or a farm deletes its ledger rows (decided 2026-11-16).
select lives_ok($$delete from auth.users where id = '00000000-0000-0000-0000-000000182b02'$$, 'a member with tokens can be deleted');
select is((select count(*)::integer from public.token_transactions where profile_id = '00000000-0000-0000-0000-000000182b02'), 0,
  'and their ledger rows go with them');
select lives_ok($$delete from auth.users where id = '00000000-0000-0000-0000-000000182a01'$$, 'a farm whose volunteers have its tokens can be deleted');
select is((select count(*)::integer from public.token_transactions where farm_id = '00000000-0000-0000-0000-000000182f01'), 0,
  'and its ledger rows go with it');

select * from finish();
rollback;
