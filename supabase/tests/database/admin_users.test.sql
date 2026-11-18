-- Listing users for administrators (admin and volunteering plan entry 8.1;
-- decisions 2026-11-17): only administrators; one row per account and per
-- open invitation; each status; a farm account named after its farm; search
-- by name, farm, or email; a farm account's farm ID (entry 9.2); the role
-- and status filters; paging with the
-- total; and nothing else about anyone. Every name here contains "Zq", and
-- the checks search for it, so the seed's accounts don't matter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(34);

-- Accounts. Invitees' roles are set after sign-up, as an invitation would.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000201a0001', 'zq-admin@example.com', '{"name": "Ada Zq Admin", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000201a0002', 'Zq-Farm@Example.com', '{"name": "Zq Contact", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000201a0003', 'zq-newfarm@example.com', '{"name": "Zq Newfarm Person", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000201a0004', 'zq-member@example.com', '{"name": "Zq Member", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000201a0005', 'zq-accepted@example.com', '{"name": "Zq Accepted Reviewer", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000201a0006', 'zq-pending@example.com', '{"name": "Zq Pending Reviewer", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000201a0007', 'zq-expired@example.com', '{"name": "Zq Expired Admin", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'admin' where id in ('00000000-0000-0000-0000-0000201a0001', '00000000-0000-0000-0000-0000201a0007');
update public.profiles set role = 'reviewer' where id in ('00000000-0000-0000-0000-0000201a0005', '00000000-0000-0000-0000-0000201a0006');
update public.profiles set created_at = '2026-10-01 12:00+00' where id = '00000000-0000-0000-0000-0000201a0004';
insert into public.farms (id, profile_id, farm_name, address_street, address_city, address_state, address_zip) values
  ('00000000-0000-0000-0000-0000201f0001', '00000000-0000-0000-0000-0000201a0002', 'Zq Orchard', '9 Private Lane', 'Salinas', 'California', '93901');

-- Invitations: accepted, pending, and expired with their logins; one still
-- open whose login is gone; and one accepted whose account was deleted.
insert into public.invitations (id, email, role, name, invited_by, expires_at, accepted_at) values
  ('00000000-0000-0000-0000-0000201b0005', 'zq-accepted@example.com', 'reviewer', 'Zq Accepted Reviewer', '00000000-0000-0000-0000-0000201a0001', now() - interval '3 days', now() - interval '4 days'),
  ('00000000-0000-0000-0000-0000201b0006', 'zq-pending@example.com', 'reviewer', 'Zq Pending Reviewer', '00000000-0000-0000-0000-0000201a0001', now() + interval '20 hours', null),
  ('00000000-0000-0000-0000-0000201b0007', 'zq-expired@example.com', 'admin', 'Zq Expired Admin', '00000000-0000-0000-0000-0000201a0001', now() - interval '2 days', null),
  ('00000000-0000-0000-0000-0000201b0008', 'zq-orphan@example.com', 'reviewer', 'Zq Orphan Reviewer', '00000000-0000-0000-0000-0000201a0001', now() + interval '10 hours', null),
  ('00000000-0000-0000-0000-0000201b0009', 'zq-gone@example.com', 'reviewer', 'Zq Gone Reviewer', '00000000-0000-0000-0000-0000201a0001', now() - interval '9 days', now() - interval '9 days');
-- When the pending one was last sent; its own trigger would set now().
set local session_replication_role = replica;
update public.invitations set updated_at = '2026-11-16 09:00+00' where id = '00000000-0000-0000-0000-0000201b0006';
set local session_replication_role = origin;

-- Only administrators.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000201a0004"}', true);
select throws_ok($$select * from public.admin_users()$$, '42501', null, 'a community member can''t list users');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000201a0002"}', true);
select throws_ok($$select * from public.admin_users()$$, '42501', null, 'nor can a farm');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000201a0005"}', true);
select throws_ok($$select * from public.admin_users()$$, '42501', null, 'nor a reviewer');
reset role;
set local role anon;
select throws_ok($$select * from public.admin_users()$$, '42501', null, 'nor anyone signed out');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000201a0001"}', true);

-- One row per account and per open invitation, by name.
select is(
  (select string_agg(name, ', ' order by name, id) from public.admin_users(p_search => 'zq', p_limit => 101)),
  'Ada Zq Admin, Zq Accepted Reviewer, Zq Expired Admin, Zq Member, Zq Newfarm Person, Zq Orchard, Zq Orphan Reviewer, Zq Pending Reviewer',
  'every account and open invitation, but not an accepted invitation whose account is gone'
);
select is(
  (select array_agg(name order by ordinality) from public.admin_users(p_search => 'zq', p_limit => 101) with ordinality),
  array['Ada Zq Admin', 'Zq Accepted Reviewer', 'Zq Expired Admin', 'Zq Member', 'Zq Newfarm Person', 'Zq Orchard', 'Zq Orphan Reviewer', 'Zq Pending Reviewer'],
  'in name order'
);
select ok((select bool_and(total_count = 8) from public.admin_users(p_search => 'zq', p_limit => 101)), 'each row carries the total');

-- Each status and its date.
select is(
  (select string_agg(name || ':' || status, ', ' order by name) from public.admin_users(p_search => 'zq', p_limit => 101) where status <> 'active'),
  'Zq Expired Admin:invitation_expired, Zq Orphan Reviewer:invited, Zq Pending Reviewer:invited',
  'open invitations show as invited or expired'
);
select is((select status from public.admin_users(p_search => 'zq-accepted') ), 'active', 'an accepted invitee is active');
select ok((select invitation_id = '00000000-0000-0000-0000-0000201b0005' and profile_id = '00000000-0000-0000-0000-0000201a0005'
  from public.admin_users(p_search => 'zq-accepted')), 'with both its profile and its invitation');
select is((select status from public.admin_users(p_search => 'zq-member')), 'active', 'a community member with no invitation is active');
select ok((select since = '2026-11-16 09:00+00'::timestamptz and profile_id = '00000000-0000-0000-0000-0000201a0006'
  from public.admin_users(p_search => 'zq-pending')), 'a pending invitee''s date is when the invitation was last sent');
select is((select since from public.admin_users(p_search => 'zq-member')), '2026-10-01 12:00+00'::timestamptz,
  'an active account''s date is when it was made');
select ok((select profile_id is null and id = '00000000-0000-0000-0000-0000201b0008' and invitation_id = id and role = 'reviewer' and email = 'zq-orphan@example.com'
  from public.admin_users(p_search => 'zq-orphan')), 'an open invitation with no login is listed by its invitation');

-- Farm accounts and emails.
select ok((select name = 'Zq Orchard' and person_name = 'Zq Contact' and farm_name = 'Zq Orchard' and role = 'farm'
  from public.admin_users(p_search => 'zq orchard')), 'a farm account is named after its farm, with its contact person');
select ok((select name = 'Zq Newfarm Person' and farm_name is null from public.admin_users(p_search => 'zq-newfarm')),
  'a farm account with no farm yet goes by the person''s name');
-- Its farm, so the Users tab can open the farm's badges (entry 9.2).
select is((select farm_id from public.admin_users(p_search => 'zq orchard')), '00000000-0000-0000-0000-0000201f0001'::uuid,
  'a farm account carries its farm''s ID');
select ok((select bool_and(farm_id is null) from public.admin_users(p_search => 'zq', p_limit => 101) where name <> 'Zq Orchard'),
  'and nobody else has one: not a farm account with no farm yet, another role, or an invitation');
select is((select email from public.admin_users(p_search => 'zq orchard')), 'zq-farm@example.com', 'emails come back in lowercase');

-- Search, ignoring case.
select is((select name from public.admin_users(p_search => '  ZQ-PENDING@example.COM ')), 'Zq Pending Reviewer', 'search finds an email, ignoring case and spaces');
select is((select name from public.admin_users(p_search => 'zq contact')), 'Zq Orchard', 'and a farm by its contact person');
select is((select name from public.admin_users(p_search => 'ZQ ORCH')), 'Zq Orchard', 'and by its farm''s name');
select is((select count(*)::integer from public.admin_users(p_search => 'zq nobody')), 0, 'no match gives no rows');

-- Filters.
select is(
  (select string_agg(name, ', ' order by name) from public.admin_users(p_search => 'zq', p_role => 'reviewer', p_limit => 101)),
  'Zq Accepted Reviewer, Zq Orphan Reviewer, Zq Pending Reviewer', 'filtering by role'
);
select is(
  (select string_agg(name, ', ' order by name) from public.admin_users(p_search => 'zq', p_status => 'invited', p_limit => 101)),
  'Zq Orphan Reviewer, Zq Pending Reviewer', 'filtering by status'
);
select is(
  (select string_agg(name || ':' || total_count, ', ' order by name) from public.admin_users(p_search => 'zq', p_role => 'farm', p_status => 'active', p_limit => 101)),
  'Zq Newfarm Person:2, Zq Orchard:2', 'both together, with the total they match'
);

-- Paging.
select is((select array_agg(name order by ordinality) from public.admin_users(p_search => 'zq', p_limit => 3) with ordinality),
  array['Ada Zq Admin', 'Zq Accepted Reviewer', 'Zq Expired Admin'], 'the first page');
select is(
  (select array_agg(name || ':' || total_count order by ordinality)
   from public.admin_users(p_search => 'zq', p_limit => 3,
     p_after_name => 'Zq Expired Admin', p_after_id => '00000000-0000-0000-0000-0000201a0007') with ordinality),
  array['Zq Member:8', 'Zq Newfarm Person:8', 'Zq Orchard:8'], 'the next page starts after the given row, with the same total'
);

-- Refusals.
select throws_ok($$select * from public.admin_users(p_status => 'deleted')$$, '22023', null, 'an unknown status is refused');
select throws_ok($$select * from public.admin_users(p_search => repeat('x', 101))$$, '22023', null, 'and a search over 100 characters');
select throws_ok($$select * from public.admin_users(p_after_name => 'Zq')$$, '22023', null, 'and half a cursor');
select throws_ok($$select * from public.admin_users(p_limit => 0)$$, '22023', null, 'and a page size of 0');

-- Nothing else about anyone: no address, phone, or other farm details.
select is(
  (select array_agg(key order by key) from public.admin_users(p_search => 'zq orchard') r, jsonb_object_keys(to_jsonb(r)) key),
  array['email', 'farm_id', 'farm_name', 'id', 'invitation_id', 'name', 'person_name', 'profile_id', 'role', 'since', 'status', 'total_count'],
  'each row has only these columns'
);
select ok(not exists (select 1 from public.admin_users(p_search => 'zq', p_limit => 101) r where to_jsonb(r)::text ~ 'Private Lane'),
  'and never the farm''s address');
reset role;

select * from finish();
rollback;
