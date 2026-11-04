-- Products: a farm manages only its own farm's products, with a valid name,
-- category, and token value; nobody else has access yet; deleting an account
-- deletes its farm's products (docs/data-model.md, products).
-- Tests act as a signed-in user by switching to the authenticated role and
-- setting the user's id in the JWT claims, which is what auth.uid() reads.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

-- Alice and Bob are farm users with farms; Carol is a community member.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'alice-products@example.com',
   '{"name": "Alice", "role": "farm", "consent_version": "consent-disclosures-v1"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'bob-products@example.com',
   '{"name": "Bob", "role": "farm", "consent_version": "consent-disclosures-v1"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'carol-products@example.com',
   '{"name": "Carol", "role": "community_member", "consent_version": "consent-disclosures-v1"}');

insert into public.farms (id, profile_id, farm_name) values
  ('00000000-0000-0000-0000-00000000aaaa', '00000000-0000-0000-0000-0000000000a1', 'Alice''s Farm'),
  ('00000000-0000-0000-0000-00000000bbbb', '00000000-0000-0000-0000-0000000000b1', 'Bob''s Farm');

insert into public.products (id, farm_id, name, category, token_value) values
  ('00000000-0000-0000-0000-0000000b0001', '00000000-0000-0000-0000-00000000bbbb', 'Bob''s Eggs', 'eggs', 4);

-- Signed in as Alice
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);

select lives_ok(
  $$insert into public.products (farm_id, name, category, token_value)
    values ('00000000-0000-0000-0000-00000000aaaa', 'Heirloom Tomatoes', 'vegetables', 5)$$,
  'a farm user can add a product to their own farm'
);
select results_eq(
  'select name from public.products',
  $$values ('Heirloom Tomatoes')$$,
  'a farm user sees only their own farm''s products'
);
select throws_ok(
  $$insert into public.products (farm_id, name, category, token_value)
    values ('00000000-0000-0000-0000-00000000bbbb', 'Planted', 'eggs', 1)$$,
  '42501', null, 'a farm user cannot add a product to another farm'
);
select throws_ok(
  $$insert into public.products (farm_id, name, category, token_value)
    values ('00000000-0000-0000-0000-00000000aaaa', '   ', 'vegetables', 5)$$,
  '23514', null, 'a product needs a name'
);
select throws_ok(
  $$insert into public.products (farm_id, name, category, token_value)
    values ('00000000-0000-0000-0000-00000000aaaa', 'Free Basil', 'herbs', 0)$$,
  '23514', null, 'a product''s token value must be greater than zero'
);
select throws_ok(
  $$insert into public.products (farm_id, name, category, token_value)
    values ('00000000-0000-0000-0000-00000000aaaa', 'Mystery', 'gadgets', 3)$$,
  '22P02', null, 'a product needs a known category'
);

select lives_ok(
  $$update public.products set name = 'Cherry Tomatoes', category = 'fruits', token_value = 6
    where name = 'Heirloom Tomatoes'$$,
  'a farm user can update their own product'
);
select is(
  (select name || ' / ' || category || ' / ' || token_value from public.products where name = 'Cherry Tomatoes'),
  'Cherry Tomatoes / fruits / 6', 'the update is saved'
);
select throws_ok(
  $$update public.products set farm_id = '00000000-0000-0000-0000-00000000bbbb' where name = 'Cherry Tomatoes'$$,
  '42501', null, 'a product cannot be moved to another farm'
);
select throws_ok(
  $$update public.products set token_value = -1 where name = 'Cherry Tomatoes'$$,
  '23514', null, 'an update cannot make the token value zero or less'
);

-- Another farm's product can't be changed or deleted (RLS hides it, so nothing matches)
update public.products set token_value = 99 where id = '00000000-0000-0000-0000-0000000b0001';
delete from public.products where id = '00000000-0000-0000-0000-0000000b0001';
reset role;
select is(
  (select token_value from public.products where id = '00000000-0000-0000-0000-0000000b0001'),
  4, 'a farm user cannot change or delete another farm''s product'
);

set local role authenticated;
select lives_ok(
  $$delete from public.products where name = 'Cherry Tomatoes'$$,
  'a farm user can delete their own product'
);
select is((select count(*)::int from public.products), 0, 'the deleted product is gone');

-- Signed in as Carol, a community member
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-0000-0000-0000000000c1", "role": "authenticated"}', true);
select is((select count(*)::int from public.products), 0, 'community members cannot read products yet');
select throws_ok(
  $$insert into public.products (farm_id, name, category, token_value)
    values ('00000000-0000-0000-0000-00000000bbbb', 'Sneaky', 'eggs', 1)$$,
  '42501', null, 'community members cannot add products'
);

-- Anonymous
reset role;
set local role anon;
select throws_ok('select count(*) from public.products', '42501', null, 'anonymous users cannot read products');
reset role;

-- Deleting an account deletes its farm and the farm's products
select lives_ok(
  $$delete from auth.users where id = '00000000-0000-0000-0000-0000000000b1'$$,
  'an account whose farm has products can be deleted'
);
select is(
  (select count(*)::int from public.products where farm_id = '00000000-0000-0000-0000-00000000bbbb'),
  0, 'the farm''s products are deleted with it'
);
select has_index('public', 'products', 'products_farm_id_idx', 'products are indexed by farm');

select * from finish();
rollback;
