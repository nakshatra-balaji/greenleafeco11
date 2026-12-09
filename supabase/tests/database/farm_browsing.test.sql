-- GLE-150: community-only farm browsing, filtering, cursor pagination, and
-- the privacy-safe list and detail shapes (docs/api.md §5.1).
begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

select has_column('public', 'farms', 'public_id', 'farms have a public browsing ID');
select col_not_null('public', 'farms', 'public_id', 'the public farm ID is required');
select col_is_unique('public', 'farms', 'public_id', 'the public farm ID is unique');

-- The checks below count listed farms, so farms already listed in this
-- database, such as the seeded ones, are unlisted first. Like everything
-- here, that is rolled back at the end.
update public.farms set listed_status = false where listed_status;

-- Two farm owners, a community member, reviewer, and administrator.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000fb0fa1', 'browse-farm-a@example.com', '{"name":"Farm A","role":"farm","consent_version":"v1"}'),
  ('00000000-0000-0000-0000-000000fb0fb1', 'browse-farm-b@example.com', '{"name":"Farm B","role":"farm","consent_version":"v1"}'),
  ('00000000-0000-0000-0000-000000fb0fc1', 'browse-farm-c@example.com', '{"name":"Farm C","role":"farm","consent_version":"v1"}'),
  ('00000000-0000-0000-0000-000000fb0fd1', 'browse-farm-d@example.com', '{"name":"Farm D","role":"farm","consent_version":"v1"}'),
  ('00000000-0000-0000-0000-000000fb0c01', 'browse-member@example.com', '{"name":"Member","role":"community_member","consent_version":"v1"}'),
  ('00000000-0000-0000-0000-000000fb0e01', 'browse-reviewer@example.com', '{"name":"Reviewer","role":"community_member","consent_version":"v1"}'),
  ('00000000-0000-0000-0000-000000fb0ad1', 'browse-admin@example.com', '{"name":"Admin","role":"community_member","consent_version":"v1"}');
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-000000fb0e01';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000fb0ad1';

insert into public.farms (
  id, public_id, profile_id, farm_name, description, approval_status, listed_status,
  contact_person, contact_phone, contact_email, address_street, address_city,
  address_state, address_zip
) values
  ('00000000-0000-0000-0000-000000fbfa01', '00000000-0000-0000-0000-000000fbda01', '00000000-0000-0000-0000-000000fb0fa1',
   'Apple Acres', 'Apples and vegetables.', true, true, 'Private A', '555-0101', 'a-private@example.com', '1 Hidden Road', 'Ithaca', 'New York', '14850'),
  ('00000000-0000-0000-0000-000000fbfb01', '00000000-0000-0000-0000-000000fbdb01', '00000000-0000-0000-0000-000000fb0fb1',
   'Berry Barn', 'Berries and preserves.', true, true, 'Private B', '555-0102', 'b-private@example.com', '2 Hidden Road', 'Fresno', 'California', '93721'),
  ('00000000-0000-0000-0000-000000fbfc01', '00000000-0000-0000-0000-000000fbdc01', '00000000-0000-0000-0000-000000fb0fc1',
   'Closed Farm', 'Not approved.', false, false, null, null, null, null, 'Albany', 'New York', '12207'),
  ('00000000-0000-0000-0000-000000fbfd01', '00000000-0000-0000-0000-000000fbdd01', '00000000-0000-0000-0000-000000fb0fd1',
   'Hidden Farm', 'Not listed.', true, false, null, null, null, null, 'Buffalo', 'New York', '14201');

insert into public.products (farm_id, name, category, token_value) values
  ('00000000-0000-0000-0000-000000fbfb01', 'Strawberries', 'fruits', 5),
  ('00000000-0000-0000-0000-000000fbfc01', 'Secret Herbs', 'herbs', 3);
-- Carrots have some left and Honey has none: the detail says only whether
-- each is sold out, never how many are left (decided 2026-12-08).
insert into public.products (farm_id, public_id, name, category, token_value, description, quantity) values
  ('00000000-0000-0000-0000-000000fbfa01', '00000000-0000-0000-0000-000000fbca01', 'Carrots', 'vegetables', 4, 'Crunchy.', 12),
  ('00000000-0000-0000-0000-000000fbfa01', '00000000-0000-0000-0000-000000fbca02', 'Honey', 'honey', 7, null, 0);

insert into public.badge_types (id, name, icon, position) values
  ('00000000-0000-0000-0000-000000fb7001', 'Browse Soil', 'soil', 9401),
  ('00000000-0000-0000-0000-000000fb7002', 'Browse Water', 'water', 9402),
  ('00000000-0000-0000-0000-000000fb7003', 'Browse Community', 'community', 9403);
insert into public.badges (
  id, public_id, farm_id, badge_type_id, granted_at, expires_at,
  status, revoked_at, revoked_reason
) values
  ('00000000-0000-0000-0000-000000fbb001', '00000000-0000-0000-0000-000000fbe001', '00000000-0000-0000-0000-000000fbfa01', '00000000-0000-0000-0000-000000fb7001', now() - interval '1 month', now() + interval '11 months', 'valid', null, null),
  ('00000000-0000-0000-0000-000000fbb002', '00000000-0000-0000-0000-000000fbe002', '00000000-0000-0000-0000-000000fbfa01', '00000000-0000-0000-0000-000000fb7002', now() - interval '13 months', now() - interval '1 month', 'valid', null, null),
  ('00000000-0000-0000-0000-000000fbb003', '00000000-0000-0000-0000-000000fbe003', '00000000-0000-0000-0000-000000fbfa01', '00000000-0000-0000-0000-000000fb7003', now() - interval '1 month', now() + interval '11 months', 'revoked', now(), 'Private reason'),
  ('00000000-0000-0000-0000-000000fbb004', '00000000-0000-0000-0000-000000fbe004', '00000000-0000-0000-0000-000000fbfb01', '00000000-0000-0000-0000-000000fb7002', now() - interval '1 month', now() + interval '11 months', 'valid', null, null);

-- Signed-out callers cannot use either browsing function.
set local role anon;
select throws_ok($$select public.list_public_farms()$$, '42501', null, 'signed-out users cannot list farms');
select throws_ok($$select public.get_public_farm('00000000-0000-0000-0000-000000fbda01')$$, '42501', null, 'signed-out users cannot open a farm');
reset role;

set local role authenticated;

-- Farms, reviewers, and administrators get no browsing data.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000fb0fa1","role":"authenticated"}', true);
select is(public.list_public_farms() -> 'farms', '[]'::jsonb, 'a farm cannot browse farms');
select is(public.get_public_farm('00000000-0000-0000-0000-000000fbda01'), null, 'a farm cannot open a public farm detail');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000fb0e01","role":"authenticated"}', true);
select is(public.list_public_farms() -> 'farms', '[]'::jsonb, 'a reviewer cannot browse farms');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000fb0ad1","role":"authenticated"}', true);
select is(public.list_public_farms() -> 'farms', '[]'::jsonb, 'an administrator cannot browse farms');

-- The community member sees only approved, listed farms, in name order.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000fb0c01","role":"authenticated"}', true);
select is(jsonb_array_length(public.list_public_farms() -> 'farms'), 2, 'only approved, listed farms appear');
select is(
  public.list_public_farms() #>> '{farms,0,farm_name}',
  'Apple Acres', 'farms are ordered by name'
);
select is(
  public.list_public_farms() #> '{farms,0,product_categories}',
  '["honey", "vegetables"]'::jsonb, 'the list has each farm''s product categories in order'
);
select is(
  jsonb_array_length(public.list_public_farms() #> '{farms,0,badges}'),
  1, 'only valid, unexpired badges appear'
);
select ok(
  public.list_public_farms()::text !~* '(fbfa01|fb0fa1|Hidden Road|14850|555-0101|a-private@example|Private A|Private reason|fbe002|fbe003|Closed Farm|Hidden Farm)',
  'the list exposes no internal ID, private address, contact data, reason, hidden farm, expired badge, or revoked badge'
);

-- Search and every approved public filter.
select is(jsonb_array_length(public.list_public_farms('  APPLE  ') -> 'farms'), 1, 'name search is trimmed and case-insensitive');
select is(jsonb_array_length(public.list_public_farms(null, 'fruits') -> 'farms'), 1, 'product category filters farms');
select is(
  public.list_public_farms(null, null, '00000000-0000-0000-0000-000000fb7002') #>> '{farms,0,farm_name}',
  'Berry Barn', 'badge type filters by a current valid badge'
);
select is(jsonb_array_length(public.list_public_farms(null, null, null, '  new york  ') -> 'farms'), 1, 'state filtering is trimmed and case-insensitive');
select is(jsonb_array_length(public.list_public_farms('none') -> 'farms'), 0, 'an unmatched search returns an empty page');

-- A one-item page carries a deterministic cursor to the second page.
select is(jsonb_array_length(public.list_public_farms(p_limit := 1) -> 'farms'), 1, 'the requested page size is used');
select is(
  public.list_public_farms(p_limit := 1) #>> '{next_after,farm_name}',
  'Apple Acres', 'a page with more results returns its last sort value'
);
select is(
  public.list_public_farms(
    p_after_name := public.list_public_farms(p_limit := 1) #>> '{next_after,farm_name}',
    p_after_public_id := (public.list_public_farms(p_limit := 1) #>> '{next_after,public_id}')::uuid,
    p_limit := 1
  ) #>> '{farms,0,farm_name}',
  'Berry Barn', 'the cursor opens the next page without repeating a farm'
);
select is(
  public.list_public_farms(
    p_after_name := 'Apple Acres',
    p_after_public_id := '00000000-0000-0000-0000-000000fbda01',
    p_limit := 1
  ) -> 'next_after',
  'null'::jsonb, 'the last page has no next cursor'
);

-- Invalid paging and overlong inputs fail as validation errors.
select throws_ok($$select public.list_public_farms(p_limit := 0)$$, '22023', 'Page size must be between 1 and 50', 'a zero page size is refused');
select throws_ok($$select public.list_public_farms(p_limit := 51)$$, '22023', 'Page size must be between 1 and 50', 'a page over the maximum is refused');
select throws_ok($$select public.list_public_farms(repeat('x', 101))$$, '22023', 'Search must be 100 characters or fewer', 'an overlong search is refused');
select throws_ok($$select public.list_public_farms(p_after_name := 'Apple Acres')$$, '22023', 'The page cursor is incomplete', 'an incomplete cursor is refused');

-- Detail adds the description and products, still without private fields.
select is(
  public.get_public_farm('00000000-0000-0000-0000-000000fbda01') ->> 'description',
  'Apples and vegetables.', 'detail includes the farm''s public description'
);
select is(
  public.get_public_farm('00000000-0000-0000-0000-000000fbda01') #> '{products,0}',
  '{"public_id":"00000000-0000-0000-0000-000000fbca01","name":"Carrots","category":"vegetables","token_value":4,"description":"Crunchy.","sold_out":false}'::jsonb,
  'detail includes public product fields in name order, without how many are left'
);
select is(
  public.get_public_farm('00000000-0000-0000-0000-000000fbda01') #> '{products,1,sold_out}',
  'true'::jsonb,
  'a product whose quantity reached zero is sold out'
);
select ok(
  public.get_public_farm('00000000-0000-0000-0000-000000fbda01')::text !~* '(fbfa01|fb0fa1|Hidden Road|14850|555-0101|a-private@example|Private A|Private reason|fbe002|fbe003)',
  'detail exposes no internal ID, private address, contact data, reason, expired badge, or revoked badge'
);
select is(public.get_public_farm('00000000-0000-0000-0000-000000fbdc01'), null, 'an unapproved farm is not found');
select is(public.get_public_farm('00000000-0000-0000-0000-000000fbdd01'), null, 'an unlisted farm is not found');
select is(public.get_public_farm('00000000-0000-0000-0000-000000fbffff'), null, 'an unknown public ID is not found');

-- The public ID remains server-owned.
select throws_ok(
  $$update public.farms set public_id = '00000000-0000-0000-0000-000000fbffff' where id = '00000000-0000-0000-0000-000000fbfa01'$$,
  '42501', null, 'a farm cannot change its public ID'
);

reset role;
select * from finish();
rollback;
