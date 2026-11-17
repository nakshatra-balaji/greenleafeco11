-- Administrators adding, editing, and turning badge types on or off (admin
-- and volunteering plan entry 2.3): who can, the rules, an issued badge
-- keeping its expiry when the duration changes, and what turning a type off
-- does.
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

insert into auth.users(id, email, raw_user_meta_data) values
('00000000-0000-0000-0000-000000173a01', 'bt-admin@example.com', '{"name":"Admin", "role":"community_member", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000173a02', 'bt-reviewer@example.com', '{"name":"Riley", "role":"community_member", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000173a03', 'bt-farm@example.com', '{"name":"Farmer", "role":"farm", "consent_version":"v1"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000173a01';
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-000000173a02';
insert into public.farms (id, profile_id, farm_name, address_street, address_city, address_state, address_zip, setup_at, approval_status) values
('00000000-0000-0000-0000-000000173f01', '00000000-0000-0000-0000-000000173a03', 'Badge Farm', '1 Road', 'Salinas', 'California', '93901', now(), true);
-- A Soil Health badge issued earlier, for its expiry and its verification.
insert into public.badges (id, public_id, farm_id, badge_type_id, granted_at, expires_at) values
('00000000-0000-0000-0000-000000173b01', '00000000-0000-0000-0000-000000173e01', '00000000-0000-0000-0000-000000173f01',
 'b4d9e000-0000-0000-0000-000000000001', '2026-06-01 12:00+00', '2027-06-01 12:00+00');

set local role authenticated;

-- Who can manage badge types.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000173a02"}', true);
select throws_ok($$select public.save_badge_type(null, 'Agroforestry', null, 'leaf', 12)$$, '42501', null, 'a reviewer can''t add a badge type');
select throws_ok($$select public.set_badge_type_active('b4d9e000-0000-0000-0000-000000000001', false)$$, '42501', null, 'or turn one off');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000173a03"}', true);
select throws_ok($$select public.save_badge_type(null, 'Agroforestry', null, 'leaf', 12)$$, '42501', null, 'nor can a farm');
reset role;
set local role anon;
select throws_ok($$select public.save_badge_type(null, 'Agroforestry', null, 'leaf', 12)$$, '42501', null, 'nor anyone signed out');
reset role;

-- Adding one.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000173a01"}', true);
select set_config('bt.id', public.save_badge_type(null, '  Agroforestry  ', '   ', 'leaf', 24)::text, true);
select ok((select name = 'Agroforestry' and description is null and icon = 'leaf' and duration_months = 24 and not active
  from public.badge_types where id = current_setting('bt.id')::uuid), 'an administrator adds a badge type, trimmed, starting turned off');
select is((select position from public.badge_types where id = current_setting('bt.id')::uuid),
  (select max(position) from public.badge_types where id <> current_setting('bt.id')::uuid) + 1, 'after the others');

-- The rules.
select throws_ok($$select public.save_badge_type(null, 'Soil Health', null, 'soil', 12)$$, '23505', null, 'the name isn''t another type''s');
select throws_ok($$select public.save_badge_type(current_setting('bt.id')::uuid, 'Soil Health', null, 'leaf', 24)$$, '23505', null,
  'not even when renaming');
select throws_ok($$select public.save_badge_type(null, 'Orchards', null, 'tree', 12)$$, '23514', null, 'the icon is one of the six');
select throws_ok($$select public.save_badge_type(null, '   ', null, 'leaf', 12)$$, '23514', null, 'the name isn''t blank');
select throws_ok($$select public.save_badge_type(null, 'Orchards', null, 'leaf', 0)$$, '23514', null, 'the duration is at least a month');
select throws_ok($$select public.save_badge_type('00000000-0000-0000-0000-000000000000', 'Ghost', null, 'leaf', 12)$$, '42501', null,
  'an unknown badge type is refused');

-- Editing one.
select lives_ok($$select public.save_badge_type(current_setting('bt.id')::uuid, 'Agroforestry and Hedgerows',
  'Show trees and hedgerows planted alongside crops.', 'flower', 18)$$, 'an administrator edits a badge type');
select ok((select name = 'Agroforestry and Hedgerows' and description like 'Show trees%' and icon = 'flower' and duration_months = 18
  and position = (select max(position) from public.badge_types) from public.badge_types where id = current_setting('bt.id')::uuid),
  'with its new name, description, icon, and duration, in the same place');

-- Turning one on.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000173a03"}', true);
select is((select count(*)::integer from public.badge_types where id = current_setting('bt.id')::uuid), 0, 'farms can''t see a type that''s off');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000173a01"}', true);
select public.set_badge_type_active(current_setting('bt.id')::uuid, true);
select ok((select active from public.badge_types where id = current_setting('bt.id')::uuid), 'the administrator turns it on');
select public.set_badge_type_active(current_setting('bt.id')::uuid, true);
select ok((select active from public.badge_types where id = current_setting('bt.id')::uuid), 'turning it on again changes nothing');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000173a03"}', true);
select is((select name from public.badge_types order by position desc limit 1), 'Agroforestry and Hedgerows', 'farms now see it, last');
select ok(public.my_badge_progress()::text like '%Agroforestry and Hedgerows%', 'on their Badges tab');

-- A changed duration applies from the next issue.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000173a01"}', true);
select public.save_badge_type('b4d9e000-0000-0000-0000-000000000001', 'Soil Health',
  'Build healthier soil through practices that protect soil structure, support soil life, and improve fertility.', 'soil', 6);
reset role;
select is((select duration_months from public.badge_types where id = 'b4d9e000-0000-0000-0000-000000000001'), 6, 'an administrator shortens Soil Health to 6 months');
select is((select expires_at from public.badges where id = '00000000-0000-0000-0000-000000173b01'), '2027-06-01 12:00+00'::timestamptz,
  'a badge already issued keeps its expiry date');

-- Turning one off.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000173a01"}', true);
select public.set_badge_type_active('b4d9e000-0000-0000-0000-000000000001', false);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000173a03"}', true);
select is((select count(*)::integer from public.badge_types where id = 'b4d9e000-0000-0000-0000-000000000001'), 0, 'a type turned off is hidden from farms');
select ok(public.my_badge_progress()::text not like '%Soil Health%', 'and leaves their Badges tab');
reset role;
set local role anon;
select is(public.get_public_badge('00000000-0000-0000-0000-000000173e01') ->> 'status', 'valid', 'but its issued badges still verify');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000173a01"}', true);
select ok((select count(*) = 1 and not bool_or(active) from public.badge_types where id = 'b4d9e000-0000-0000-0000-000000000001'),
  'the administrator still sees it, turned off');
select public.set_badge_type_active('b4d9e000-0000-0000-0000-000000000001', true);
select ok((select active from public.badge_types where id = 'b4d9e000-0000-0000-0000-000000000001'), 'and can turn it back on');
select throws_ok($$select public.set_badge_type_active('00000000-0000-0000-0000-000000000000', true)$$, '42501', null, 'an unknown type is refused');

-- Nobody writes the table directly.
select throws_ok($$insert into public.badge_types (name, icon, position) values ('Sneaky', 'leaf', 99)$$, '42501', null,
  'not even an administrator writes badge types directly');
select throws_ok($$update public.badge_types set duration_months = 1$$, '42501', null, 'or changes them');

reset role;
select * from finish();
rollback;
