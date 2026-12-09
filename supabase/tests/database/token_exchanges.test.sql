-- Redeeming a farm's products for its tokens, at once (decided 2026-12-08;
-- api.md §6.8, §6.23, and §6.24): the wallet's products, who can redeem and
-- what's refused, retries, quantities running out, the farm's redemptions
-- and handing them over, what each role reads, the audit log, protecting
-- redeemed products, and deleting a member.
begin;
create extension if not exists pgtap with schema extensions;
select plan(56);

insert into auth.users(id, email, raw_user_meta_data) values
('00000000-0000-0000-0000-000000120a01', 'tx-farm@example.com', '{"name":"Redeem Farmer", "role":"farm", "consent_version":"v2"}'),
('00000000-0000-0000-0000-000000120a02', 'tx-quiet@example.com', '{"name":"Quiet Farmer", "role":"farm", "consent_version":"v2"}'),
('00000000-0000-0000-0000-000000120a03', 'tx-new@example.com', '{"name":"New Farmer", "role":"farm", "consent_version":"v2"}'),
('00000000-0000-0000-0000-000000120b01', 'tx-ana@example.com', '{"name":"Ana", "role":"community_member", "consent_version":"v2"}'),
('00000000-0000-0000-0000-000000120b02', 'tx-ben@example.com', '{"name":"Ben", "role":"community_member", "consent_version":"v2"}'),
('00000000-0000-0000-0000-000000120b03', 'tx-cal@example.com', '{"name":"Cal", "role":"community_member", "consent_version":"v2"}'),
('00000000-0000-0000-0000-000000120a09', 'tx-admin@example.com', '{"name":"Audit Admin", "role":"community_member", "consent_version":"v2"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000120a09';

-- An approved, listed farm; an approved farm that has unlisted; and one not
-- approved yet.
insert into public.farms (id, public_id, profile_id, farm_name, address_street, address_city, address_state, address_zip, setup_at, approval_status, listed_status) values
('00000000-0000-0000-0000-000000120f01', '00000000-0000-0000-0000-000000120e01', '00000000-0000-0000-0000-000000120a01', 'Redeem Farm', '1 Road', 'Salinas', 'California', '93901', now(), true, true),
('00000000-0000-0000-0000-000000120f02', '00000000-0000-0000-0000-000000120e02', '00000000-0000-0000-0000-000000120a02', 'Quiet Farm', '2 Road', 'Ames', 'Iowa', '50010', now(), true, false),
('00000000-0000-0000-0000-000000120f03', '00000000-0000-0000-0000-000000120e03', '00000000-0000-0000-0000-000000120a03', 'New Farm', '3 Road', 'Boise', 'Idaho', '83702', now(), false, false);

-- Tokens come from completed volunteering: Ana has 20 at Redeem Farm, 10 at
-- Quiet Farm, and 5 at New Farm (credited before a test only); Ben has 3 at
-- Redeem Farm; Cal has none. The opportunity rules refuse past starts, so
-- they're switched off for these inserts; the whole test is rolled back.
alter table public.volunteer_opportunities disable trigger volunteer_opportunities_check;
insert into public.volunteer_opportunities (id, farm_id, title, capacity, start_at, end_at, token_amt) values
('00000000-0000-0000-0000-000000120c01', '00000000-0000-0000-0000-000000120f01', 'Harvest', 5, now() - interval '3 hours', now() - interval '1 hour', 20),
('00000000-0000-0000-0000-000000120c02', '00000000-0000-0000-0000-000000120f01', 'Weeding', 5, now() - interval '3 hours', now() - interval '1 hour', 3),
('00000000-0000-0000-0000-000000120c03', '00000000-0000-0000-0000-000000120f02', 'Quiet day', 5, now() - interval '3 hours', now() - interval '1 hour', 10),
('00000000-0000-0000-0000-000000120c04', '00000000-0000-0000-0000-000000120f03', 'Early day', 5, now() - interval '3 hours', now() - interval '1 hour', 5);
alter table public.volunteer_opportunities enable trigger volunteer_opportunities_check;

insert into public.volunteer_signups (id, volunteer_opportunity_id, profile_id, status) values
('00000000-0000-0000-0000-000000120d01', '00000000-0000-0000-0000-000000120c01', '00000000-0000-0000-0000-000000120b01', 'complete'),
('00000000-0000-0000-0000-000000120d02', '00000000-0000-0000-0000-000000120c02', '00000000-0000-0000-0000-000000120b02', 'complete'),
('00000000-0000-0000-0000-000000120d03', '00000000-0000-0000-0000-000000120c03', '00000000-0000-0000-0000-000000120b01', 'complete'),
('00000000-0000-0000-0000-000000120d04', '00000000-0000-0000-0000-000000120c04', '00000000-0000-0000-0000-000000120b01', 'complete');

insert into public.token_transactions (kind, profile_id, farm_id, volunteer_signup_id, amount) values
('credit', '00000000-0000-0000-0000-000000120b01', '00000000-0000-0000-0000-000000120f01', '00000000-0000-0000-0000-000000120d01', 20),
('credit', '00000000-0000-0000-0000-000000120b02', '00000000-0000-0000-0000-000000120f01', '00000000-0000-0000-0000-000000120d02', 3),
('credit', '00000000-0000-0000-0000-000000120b01', '00000000-0000-0000-0000-000000120f02', '00000000-0000-0000-0000-000000120d03', 10),
('credit', '00000000-0000-0000-0000-000000120b01', '00000000-0000-0000-0000-000000120f03', '00000000-0000-0000-0000-000000120d04', 5);

-- Eggs: two left. Herbs and Honey: no limit. Jam: marked sold out by hand.
-- Cheese and Seeds check that one token is said as "token".
insert into public.products (farm_id, public_id, name, category, token_value, description, quantity, sold_out) values
('00000000-0000-0000-0000-000000120f01', '00000000-0000-0000-0000-000000120071', 'Eggs', 'eggs', 5, 'A dozen.', 2, false),
('00000000-0000-0000-0000-000000120f01', '00000000-0000-0000-0000-000000120072', 'Honey', 'honey', 8, null, null, false),
('00000000-0000-0000-0000-000000120f01', '00000000-0000-0000-0000-000000120073', 'Jam', 'fruits', 4, null, 9, true),
('00000000-0000-0000-0000-000000120f01', '00000000-0000-0000-0000-000000120076', 'Herbs', 'herbs', 3, null, null, false),
('00000000-0000-0000-0000-000000120f02', '00000000-0000-0000-0000-000000120074', 'Bread', 'grains', 6, null, null, false),
('00000000-0000-0000-0000-000000120f02', '00000000-0000-0000-0000-000000120077', 'Cheese', 'dairy', 5, null, null, false),
('00000000-0000-0000-0000-000000120f02', '00000000-0000-0000-0000-000000120078', 'Seeds', 'other', 1, null, null, false),
('00000000-0000-0000-0000-000000120f03', '00000000-0000-0000-0000-000000120075', 'Soap', 'other', 1, null, null, false);

set local role authenticated;

-- The wallet's products ------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000120b01"}', true);
select results_eq(
  $$select name, description, token_value, sold_out from public.farm_wallet_products('00000000-0000-0000-0000-000000120e01')$$,
  $$values ('Eggs', 'A dozen.', 5, false), ('Herbs', null, 3, false), ('Honey', null, 8, false), ('Jam', null, 4, true)$$,
  'a member with tokens at a farm sees its products by name, each sold out or not'
);
select results_eq(
  $$select name from public.farm_wallet_products('00000000-0000-0000-0000-000000120e02')$$,
  $$values ('Bread'), ('Cheese'), ('Seeds')$$,
  'and still sees them once the farm has unlisted'
);
select is_empty(
  $$select * from public.farm_wallet_products('00000000-0000-0000-0000-000000120e03')$$,
  'but not while the farm isn''t approved'
);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000120b03"}', true);
select is_empty(
  $$select * from public.farm_wallet_products('00000000-0000-0000-0000-000000120e01')$$,
  'a member with no tokens or history at the farm sees none'
);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000120a01"}', true);
select is_empty(
  $$select * from public.farm_wallet_products('00000000-0000-0000-0000-000000120e01')$$,
  'nor does a farm'
);

-- What's refused --------------------------------------------------------------

select throws_ok(
  $$select * from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120072', 1, 8, '00000000-0000-0000-0000-000000120900')$$,
  '42501', null, 'a farm can''t redeem'
);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000120b01"}', true);
select throws_ok(
  $$select * from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120072', 0, 8, '00000000-0000-0000-0000-000000120900')$$,
  '22023', null, 'a member redeems at least one'
);
select throws_ok(
  $$select * from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120072', 1, 8, null)$$,
  '22023', null, 'with a request ID'
);
select throws_ok(
  $$select * from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120072', 1, null, '00000000-0000-0000-0000-000000120900')$$,
  '22023', null, 'and the price they were shown'
);
select throws_ok(
  $$select * from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120999', 1, 8, '00000000-0000-0000-0000-000000120900')$$,
  'P0002', null, 'an unknown product is not found'
);
select throws_ok(
  $$select * from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120075', 1, 1, '00000000-0000-0000-0000-000000120900')$$,
  'P0002', null, 'nor is one at a farm that isn''t approved'
);
select throws_ok(
  $$select * from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120071', 1, 4, '00000000-0000-0000-0000-000000120900')$$,
  'GL005', 'The price has changed to 5 tokens', 'a price that has changed spends nothing'
);
select throws_ok(
  $$select * from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120073', 1, 4, '00000000-0000-0000-0000-000000120900')$$,
  'GL003', 'Sold out', 'a product marked sold out can''t be redeemed, whatever its quantity'
);

-- Redeeming, retries, and running out ------------------------------------------

select results_eq(
  $$select amount, token_balance from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120071', 1, 5, '00000000-0000-0000-0000-000000120901')$$,
  $$values (-5, 15)$$,
  'Ana redeems an egg box at once, and gets her balance after'
);
select results_eq(
  $$select amount, token_balance from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120071', 1, 5, '00000000-0000-0000-0000-000000120901')$$,
  $$values (-5, 15)$$,
  'repeating the request returns the same redemption'
);
reset role;
select is((select count(*)::int from public.token_transactions where kind = 'exchange' and profile_id = '00000000-0000-0000-0000-000000120b01'),
  1, 'without spending again');
select is((select quantity from public.products where public_id = '00000000-0000-0000-0000-000000120071'),
  1, 'or lowering the quantity again');
select is(
  (select row(kind, farm_id, quantity, amount)::text from public.token_transactions where request_id = '00000000-0000-0000-0000-000000120901'),
  '(exchange,00000000-0000-0000-0000-000000120f01,1,-5)',
  'the ledger has one exchange in the farm''s tokens, at the product''s price'
);
select is(
  (select count(*)::int from audit.audit_log where table_name = 'products' and action = 'update'
     and profile_id = '00000000-0000-0000-0000-000000120b01' and new_data ->> 'quantity' = '1'),
  1, 'the lower quantity is logged against the member who redeemed'
);
select set_config('tx.egg1', (select id::text from public.token_transactions where request_id = '00000000-0000-0000-0000-000000120901'), true);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000120b01"}', true);

select throws_ok(
  $$select * from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120071', 2, 5, '00000000-0000-0000-0000-000000120902')$$,
  'GL003', 'Sold out', 'asking for more than are left is refused, without saying how many'
);
select results_eq(
  $$select token_balance from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120071', 1, 5, '00000000-0000-0000-0000-000000120903')$$,
  $$values (10)$$,
  'the last egg box can be redeemed'
);
select throws_ok(
  $$select * from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120071', 1, 5, '00000000-0000-0000-0000-000000120904')$$,
  'GL003', 'Sold out', 'and then it''s sold out'
);
select is(
  (select sold_out from public.farm_wallet_products('00000000-0000-0000-0000-000000120e01') where name = 'Eggs'),
  true, 'which the wallet shows'
);
select throws_ok(
  $$select * from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120072', 2, 8, '00000000-0000-0000-0000-000000120905')$$,
  'GL004', 'You need 6 more tokens', 'a member can''t spend more than their balance at the farm'
);
select results_eq(
  $$select token_balance from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120074', 1, 6, '00000000-0000-0000-0000-000000120906')$$,
  $$values (4)$$,
  'tokens from a farm that has unlisted can still be spent there'
);
select throws_ok(
  $$select * from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120077', 1, 5, '00000000-0000-0000-0000-000000120909')$$,
  'GL004', 'You need 1 more token', 'one token short says "token"'
);
select throws_ok(
  $$select * from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120078', 1, 2, '00000000-0000-0000-0000-000000120910')$$,
  'GL005', 'The price has changed to 1 token', 'and so does a price of one'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000120b02"}', true);
select throws_ok(
  $$select * from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120072', 1, 8, '00000000-0000-0000-0000-000000120907')$$,
  'GL004', 'You need 5 more tokens', 'Ben''s 3 tokens don''t cover Honey'
);
select throws_ok(
  $$select * from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120076', 1, 3, '00000000-0000-0000-0000-000000120901')$$,
  '22023', 'That request ID has already been used', 'another member''s request ID is refused'
);
select results_eq(
  $$select token_balance from public.exchange_tokens_for_product('00000000-0000-0000-0000-000000120076', 1, 3, '00000000-0000-0000-0000-000000120908')$$,
  $$values (0)$$,
  'a member can spend down to zero'
);

-- The farm's side ------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000120a01"}', true);
select bag_eq(
  $$select member_name, product_name, quantity, handed_over_at from public.farm_redemptions(true)$$,
  $$values ('Ana', 'Eggs', 1, null::timestamptz), ('Ana', 'Eggs', 1, null), ('Ben', 'Herbs', 1, null)$$,
  'the farm sees its own redemptions waiting, each with the member''s name, product, and quantity'
);
select is_empty($$select * from public.farm_redemptions(false)$$, 'none are handed over yet');
select throws_ok($$select * from public.farm_redemptions(null)$$, '22023', null, 'it chooses waiting or handed over');
select throws_ok($$select * from public.farm_redemptions(true, 101)$$, '22023', null, 'and pages of up to 100');
select throws_ok($$select * from public.farm_redemptions(true, 10, now(), null)$$, '22023', null, 'with whole cursors');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000120a02"}', true);
select results_eq(
  $$select member_name, product_name from public.farm_redemptions(true)$$,
  $$values ('Ana', 'Bread')$$,
  'an unlisted farm sees only its own'
);
select throws_ok(
  format($$select public.mark_redemption_handed_over(%L)$$, current_setting('tx.egg1')),
  '42501', null, 'and can''t hand over another farm''s redemption'
);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000120b01"}', true);
select is_empty($$select * from public.farm_redemptions(true)$$, 'a member sees no farm''s redemptions');
select throws_ok(
  format($$select public.mark_redemption_handed_over(%L)$$, current_setting('tx.egg1')),
  '42501', null, 'nor hands one over'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000120a01"}', true);
select isnt(public.mark_redemption_handed_over(current_setting('tx.egg1')::uuid), null,
  'the farm marks a redemption handed over');
select is(public.mark_redemption_handed_over(current_setting('tx.egg1')::uuid),
  (select handed_over_at from public.farm_redemptions(false) where exchange_id = current_setting('tx.egg1')::uuid),
  'marking it again returns the first time');
select is((select count(*)::int from public.farm_redemptions(true)), 2, 'two are still waiting');
select is((select count(*)::int from public.farm_redemptions(false)), 1, 'and one is handed over');
select throws_ok(
  $$select public.mark_redemption_handed_over('00000000-0000-0000-0000-000000120999')$$,
  '42501', null, 'an unknown redemption is refused'
);

-- What members and farms read -------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000120b01"}', true);
select bag_eq(
  $$select product_name, handed_over_at is not null from public.my_token_history() where kind = 'exchange'$$,
  $$values ('Eggs', true), ('Eggs', false), ('Bread', false)$$,
  'the member''s history says which redemptions were handed over'
);
select throws_ok('select count(*) from public.redemption_handovers', '42501', null,
  'nobody reads hand-overs directly');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000120a01"}', true);
select is_empty('select * from public.token_transactions', 'farms still read no ledger rows');

-- The audit log ---------------------------------------------------------------

reset role;
select is(
  (select count(*)::int from audit.audit_log where table_name = 'redemption_handovers' and action = 'create'
     and record_id = current_setting('tx.egg1')::uuid and profile_id = '00000000-0000-0000-0000-000000120a01'),
  1, 'a hand-over is logged against its redemption and the farm'
);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000120a09"}', true);
select results_eq(
  $$select event_type, subject_kind, subject_name, member_name, farm_name from public.admin_audit_events(array['tokens'], p_limit := 101)
    where changes @> '[{"table":"redemption_handovers"}]'$$,
  $$values ('tokens', 'token', 'Eggs', 'Ana', 'Redeem Farm')$$,
  'administrators read a hand-over as a token event about its redemption'
);

-- Products -------------------------------------------------------------------

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000120a01"}', true);
select throws_ok(
  $$delete from public.products where public_id = '00000000-0000-0000-0000-000000120071'$$,
  '23503', null, 'a redeemed product can''t be deleted'
);
select lives_ok(
  $$update public.products set description = 'Raw.', quantity = 3, sold_out = true where public_id = '00000000-0000-0000-0000-000000120072'$$,
  'the farm sets a description, a quantity, and sold out'
);
select throws_ok(
  $$update public.products set public_id = gen_random_uuid() where public_id = '00000000-0000-0000-0000-000000120072'$$,
  '42501', null, 'but never the public ID'
);
select throws_ok(
  $$update public.products set description = repeat('x', 501) where public_id = '00000000-0000-0000-0000-000000120072'$$,
  '23514', null, 'a description is at most 500 characters'
);
select throws_ok(
  $$update public.products set description = '   ' where public_id = '00000000-0000-0000-0000-000000120072'$$,
  '23514', null, 'and isn''t blank'
);
select throws_ok(
  $$update public.products set quantity = -1 where public_id = '00000000-0000-0000-0000-000000120072'$$,
  '23514', null, 'a quantity is never below zero'
);

-- Deleting a member ------------------------------------------------------------

reset role;
delete from auth.users where id = '00000000-0000-0000-0000-000000120b01';
select is((select count(*)::int from public.redemption_handovers), 0,
  'deleting a member deletes their redemptions and hand-overs with their ledger rows');

select * from finish();
rollback;
