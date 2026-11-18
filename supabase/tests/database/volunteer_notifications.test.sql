-- GLE-191: active volunteers are notified once per opportunity change, can
-- read and mark only their own notifications, and other roles are refused.
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000191f01', 'gle191-farm@example.com', '{"name":"Farm","role":"farm","consent_version":"v1"}'),
  ('00000000-0000-0000-0000-000000191c01', 'gle191-member@example.com', '{"name":"Member","role":"community_member","consent_version":"v1"}'),
  ('00000000-0000-0000-0000-000000191c02', 'gle191-withdrew@example.com', '{"name":"Withdrew","role":"community_member","consent_version":"v1"}'),
  ('00000000-0000-0000-0000-000000191a01', 'gle191-admin@example.com', '{"name":"Admin","role":"community_member","consent_version":"v1"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000191a01';

insert into public.farms (id, profile_id, farm_name, setup_at, approval_status, listed_status,
  address_street, address_city, address_state, address_zip, time_zone)
values ('00000000-0000-0000-0000-000000191001', '00000000-0000-0000-0000-000000191f01',
  'Notification Farm', now(), true, true, '1 Harvest Lane', 'Ithaca', 'New York', '14850', 'America/New_York');

insert into public.volunteer_opportunities (
  id, farm_id, title, description, capacity, start_at, end_at, token_amt
) values (
  '00000000-0000-0000-0000-000000191002', '00000000-0000-0000-0000-000000191001',
  'Harvest morning', 'Pick fall vegetables.', 5, now() + interval '10 days',
  now() + interval '10 days 2 hours', 10
);

-- One member stays signed up; the other withdraws and must not be notified.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000191c01","role":"authenticated"}', true);
select public.join_volunteer_opportunity('00000000-0000-0000-0000-000000191002', 1);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000191c02","role":"authenticated"}', true);
select set_config('gle191.withdrawn_signup', (public.join_volunteer_opportunity('00000000-0000-0000-0000-000000191002', 1)).id::text, true);
select public.withdraw_volunteer_signup(current_setting('gle191.withdrawn_signup')::uuid);

-- The owning farm changes one field.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000191f01","role":"authenticated"}', true);
update public.volunteer_opportunities set description = 'Pick and pack fall vegetables.'
where id = '00000000-0000-0000-0000-000000191002';
reset role;

select has_table('public', 'notifications', 'notifications are stored durably');
select is((select count(*) from public.notifications)::integer, 1, 'one active volunteer receives one notification');
select is((select count(*) from public.notifications where profile_id = '00000000-0000-0000-0000-000000191c02')::integer,
  0, 'a withdrawn volunteer is not notified');
select is((select kind::text from public.notifications), 'volunteer_opportunity_changed', 'the change kind is recorded');
select is((select changed_fields from public.notifications), array['description'], 'the changed field is named');
select matches((select message from public.notifications), 'changed description.*Harvest morning', 'the message identifies the change and opportunity');

-- Several changed fields in one save still produce one notification.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000191f01","role":"authenticated"}', true);
update public.volunteer_opportunities set title = 'Harvest and packing morning', capacity = 6
where id = '00000000-0000-0000-0000-000000191002';
reset role;
select is((select count(*) from public.notifications)::integer, 2, 'one save creates one more notification');
select ok((select changed_fields @> array['title', 'capacity'] from public.notifications
  where changed_fields @> array['title'] limit 1), 'one notification names every field changed in the save');

update public.volunteer_opportunities set updated_at = clock_timestamp()
where id = '00000000-0000-0000-0000-000000191002';
select is((select count(*) from public.notifications)::integer, 2, 'an internal timestamp change does not notify');

-- Row access remains private.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000191c01","role":"authenticated"}', true);
select is((select count(*) from public.notifications)::integer, 2, 'the member reads their own notification rows');
select is((select count(*) from public.my_notifications())::integer, 2, 'the member lists their notifications through the function');
select is(public.unread_notification_count(), 2, 'the unread count includes both changes');
select is((select count(*) from public.my_notifications(1))::integer, 1, 'the requested page size is observed');
select throws_ok($$select public.my_notifications(0)$$, '22023', null, 'a page has at least one notification');
select throws_ok($$select public.my_notifications(101)$$, '22023', null, 'a page has at most 100 notifications');
select throws_ok($$select public.my_notifications(20, now(), null)$$, '22023', null, 'a page cursor needs both values');

select set_config('gle191.notification', (select id::text from public.my_notifications() limit 1), true);
select isnt(public.mark_notification_read(current_setting('gle191.notification')::uuid), null::timestamptz, 'the member marks one notification read');
select is(public.unread_notification_count(), 1, 'marking one read lowers the unread count');
select is(public.mark_notification_read(current_setting('gle191.notification')::uuid),
  (select read_at from public.notifications where id = current_setting('gle191.notification')::uuid),
  'marking the same notification again is safe');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000191c02","role":"authenticated"}', true);
select is((select count(*) from public.notifications)::integer, 0, 'another member reads none of the first member''s notifications');
select throws_ok(format('select public.mark_notification_read(%L)', current_setting('gle191.notification')),
  '42501', null, 'another member cannot mark it read');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000191c01","role":"authenticated"}', true);
select is(public.mark_all_notifications_read(), 1, 'mark all updates the remaining unread notification');
select is(public.unread_notification_count(), 0, 'nothing remains unread');

-- Cancelling uses the same durable channel and includes the farm's reason.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000191f01","role":"authenticated"}', true);
select public.cancel_volunteer_opportunity('00000000-0000-0000-0000-000000191002', 'Storm forecast');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000191c01","role":"authenticated"}', true);
select is(public.unread_notification_count(), 1, 'cancellation creates a new unread notification');
select is((select kind::text from public.my_notifications()
  where kind = 'volunteer_opportunity_cancelled' limit 1),
  'volunteer_opportunity_cancelled', 'cancellation has its own kind');
select matches((select message from public.my_notifications()
  where kind = 'volunteer_opportunity_cancelled' limit 1),
  'Storm forecast', 'the cancellation reason is shown to the volunteer');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000191a01","role":"authenticated"}', true);
select throws_ok($$select public.my_notifications()$$, '42501', null, 'an administrator has no member notification center');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000191f01","role":"authenticated"}', true);
select throws_ok($$select public.unread_notification_count()$$, '42501', null, 'a farm cannot read a member notification count');

reset role;
set local role anon;
select throws_ok($$select public.my_notifications()$$, '42501', null, 'a signed-out caller cannot list notifications');
reset role;

select * from finish();
rollback;
