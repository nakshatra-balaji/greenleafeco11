-- Reading the audit log as events (audit log plan step 2): only
-- administrators; the checks on each filter; how rows become events; names,
-- including deleted ones; private values; filters and paging.
-- A real review, badge, and volunteer confirmation check that events match
-- what the app writes. Rows written straight into the log, dated 2001, check
-- what one test transaction can't: separate transactions, and set times for
-- the date range and paging. Every query is limited to one or the other, so
-- other rows in the log don't matter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(28);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000ae00f001', 'ae-farm@example.com', '{"name": "Fay Zq Farmer", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000ae00b001', 'ae-member@example.com', '{"name": "Max Zq Member", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000ae00a001', 'ae-admin@example.com', '{"name": "Ada Zq Admin", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000ae00e001', 'ae-reviewer@example.com', '{"name": "Rae Zq Reviewer", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000ae00a001';
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-0000ae00e001';

-- Only administrators.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000ae00e001", "role": "authenticated"}', true);
select throws_ok($$select * from public.admin_audit_events()$$, '42501', null, 'a reviewer can''t read events');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000ae00f001", "role": "authenticated"}', true);
select throws_ok($$select * from public.admin_audit_events()$$, '42501', null, 'nor can a farm');
reset role;
set local role anon;
select set_config('request.jwt.claims', '', true);
select throws_ok($$select * from public.admin_audit_events()$$, '42501', null, 'nor anyone signed out');
reset role;

-- The checks on each filter.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000ae00a001", "role": "authenticated"}', true);
select throws_ok($$select * from public.admin_audit_events(p_types => array['farms', 'weather'])$$, '22023', null,
  'an unknown type is refused');
select throws_ok($$select * from public.admin_audit_events(p_limit => 102)$$, '22023', null,
  'so is a limit over 101');
select throws_ok($$select * from public.admin_audit_events(p_search => repeat('a', 101))$$, '22023', null,
  'and a search over 100 characters');
select throws_ok($$select * from public.admin_audit_events(p_from => '2001-01-02', p_to => '2001-01-01')$$, '22023', null,
  'and a range that ends before it starts');
select throws_ok($$select * from public.admin_audit_events(p_before_at => now())$$, '22023', null,
  'and half a cursor');
reset role;

-- Rows written straight into the log, as the triggers would in five
-- separate transactions in January 2001. A farm that's no longer in the
-- database, made by an account that's since been deleted, changed by Fay
-- twice, then by SQL and Ada in one transaction; and an invitation Ada sent.
insert into audit.audit_log (id, profile_id, table_name, record_id, action, old_data, new_data, transaction_id, changed_at) values
  ('00000000-0000-0000-0000-0000ae00e101', '00000000-0000-0000-0000-0000ae00d0d0', 'farms', '00000000-0000-0000-0000-0000ae00fa99', 'create',
   null,
   '{"id": "00000000-0000-0000-0000-0000ae00fa99", "farm_name": "Ghost Zq Farm", "contact_phone": "555-0100", "description": "Old", "listed_status": false, "approval_status": false, "updated_at": "2001-01-01T10:00:00+00:00"}',
   '9000000001', '2001-01-01 10:00:00+00'),
  ('00000000-0000-0000-0000-0000ae00e102', '00000000-0000-0000-0000-0000ae00f001', 'farms', '00000000-0000-0000-0000-0000ae00fa99', 'update',
   '{"id": "00000000-0000-0000-0000-0000ae00fa99", "farm_name": "Ghost Zq Farm", "contact_phone": "555-0100", "description": "Old", "listed_status": false, "approval_status": false, "updated_at": "2001-01-01T10:00:00+00:00"}',
   '{"id": "00000000-0000-0000-0000-0000ae00fa99", "farm_name": "Ghost Zq Farm", "contact_phone": "555-0199", "description": "New", "listed_status": false, "approval_status": false, "updated_at": "2001-01-02T10:00:00+00:00"}',
   '9000000002', '2001-01-02 10:00:00+00'),
  ('00000000-0000-0000-0000-0000ae00e103', '00000000-0000-0000-0000-0000ae00f001', 'farms', '00000000-0000-0000-0000-0000ae00fa99', 'update',
   '{"id": "00000000-0000-0000-0000-0000ae00fa99", "farm_name": "Ghost Zq Farm", "contact_phone": "555-0199", "description": "New", "listed_status": false, "approval_status": false}',
   '{"id": "00000000-0000-0000-0000-0000ae00fa99", "farm_name": "Ghost Zq Farm", "contact_phone": "555-0199", "description": "New", "listed_status": true, "approval_status": false}',
   '9000000003', '2001-01-03 10:00:00+00'),
  ('00000000-0000-0000-0000-0000ae00e104', null, 'farms', '00000000-0000-0000-0000-0000ae00fa99', 'update',
   '{"id": "00000000-0000-0000-0000-0000ae00fa99", "farm_name": "Ghost Zq Farm", "contact_phone": "555-0199", "description": "New", "listed_status": true, "approval_status": false}',
   '{"id": "00000000-0000-0000-0000-0000ae00fa99", "farm_name": "Ghost Zq Farm", "contact_phone": "555-0199", "description": "Newer", "listed_status": true, "approval_status": false}',
   '9000000004', '2001-01-04 10:00:00+00'),
  ('00000000-0000-0000-0000-0000ae00e105', '00000000-0000-0000-0000-0000ae00a001', 'farms', '00000000-0000-0000-0000-0000ae00fa99', 'update',
   '{"id": "00000000-0000-0000-0000-0000ae00fa99", "farm_name": "Ghost Zq Farm", "contact_phone": "555-0199", "description": "Newer", "listed_status": true, "approval_status": false}',
   '{"id": "00000000-0000-0000-0000-0000ae00fa99", "farm_name": "Ghost Zq Farm", "contact_phone": "555-0199", "description": "Newer", "listed_status": true, "approval_status": true}',
   '9000000004', '2001-01-04 10:00:01+00'),
  ('00000000-0000-0000-0000-0000ae00e106', '00000000-0000-0000-0000-0000ae00a001', 'invitations', '00000000-0000-0000-0000-0000ae00c001', 'create',
   null,
   '{"id": "00000000-0000-0000-0000-0000ae00c001", "email": "ivy-zq@example.com", "name": "Ivy Zq", "role": "reviewer", "invited_by": "00000000-0000-0000-0000-0000ae00a001"}',
   '9000000005', '2001-01-05 10:00:00+00');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000ae00a001", "role": "authenticated"}', true);

select results_eq(
  $$select event_type, actor_id from public.admin_audit_events(p_from => '2001-01-01', p_to => '2001-02-01')
    order by occurred_at, event_id$$,
  $$values
    ('farms', '00000000-0000-0000-0000-0000ae00d0d0'::uuid),
    ('farms', '00000000-0000-0000-0000-0000ae00f001'::uuid),
    ('farms', '00000000-0000-0000-0000-0000ae00f001'::uuid),
    ('farms', null::uuid),
    ('farms', '00000000-0000-0000-0000-0000ae00a001'::uuid),
    ('invitations', '00000000-0000-0000-0000-0000ae00a001'::uuid)$$,
  'changes in separate transactions, or by different people in one, are separate events'
);
select results_eq(
  $$select event_id from public.admin_audit_events(p_from => '2001-01-02 10:00+00', p_to => '2001-01-03 10:00+00')$$,
  $$values ('00000000-0000-0000-0000-0000ae00e102'::uuid)$$,
  'the date range includes its start and excludes its end'
);
select results_eq(
  $$select event_id, total_count from public.admin_audit_events(p_from => '2001-01-01', p_to => '2001-02-01', p_limit => 2)$$,
  $$values ('00000000-0000-0000-0000-0000ae00e106'::uuid, 6::bigint), ('00000000-0000-0000-0000-0000ae00e105'::uuid, 6::bigint)$$,
  'a page is newest first, with the count of every matching event'
);
select results_eq(
  $$select event_id, total_count from public.admin_audit_events(p_from => '2001-01-01', p_to => '2001-02-01', p_limit => 2,
      p_before_at => '2001-01-04 10:00:01+00', p_before_id => '00000000-0000-0000-0000-0000ae00e105')$$,
  $$values ('00000000-0000-0000-0000-0000ae00e104'::uuid, 6::bigint), ('00000000-0000-0000-0000-0000ae00e103'::uuid, 6::bigint)$$,
  'and the next page starts after the cursor'
);
select is(
  (select count(*)::int from public.admin_audit_events(p_types => array['farms'], p_from => '2001-01-01', p_to => '2001-02-01')),
  5,
  'the type filter keeps only its type'
);
select is(
  (select count(*)::int from public.admin_audit_events(p_types => array['farms', 'invitations'], p_from => '2001-01-01', p_to => '2001-02-01'))
    + (select count(*)::int from public.admin_audit_events(p_types => array[]::text[], p_from => '2001-01-01', p_to => '2001-02-01')),
  12,
  'several types can be chosen, and none means every type'
);
select is(
  (select count(*)::int from public.admin_audit_events(p_search => 'ghost', p_from => '2001-01-01', p_to => '2001-02-01')),
  5,
  'a search finds a farm by the name the log last recorded, once it''s gone'
);
select results_eq(
  $$select event_id from public.admin_audit_events(p_search => '  FAY ZQ ', p_from => '2001-01-01', p_to => '2001-02-01')
    order by occurred_at$$,
  $$values ('00000000-0000-0000-0000-0000ae00e102'::uuid), ('00000000-0000-0000-0000-0000ae00e103'::uuid)$$,
  'and the person who acted, ignoring case and spaces around it'
);
select results_eq(
  $$select actor_id, actor_name, subject_name from public.admin_audit_events(p_event_id => '00000000-0000-0000-0000-0000ae00e101')$$,
  $$values ('00000000-0000-0000-0000-0000ae00d0d0'::uuid, null::text, 'Ghost Zq Farm')$$,
  'a deleted account has no name; a deleted farm keeps its last'
);
select is(
  (select changes -> 0 -> 'fields' from public.admin_audit_events(p_event_id => '00000000-0000-0000-0000-0000ae00e102')),
  '[{"name": "contact_phone", "private": true}, {"name": "description", "private": false, "old": "Old", "new": "New"}]'::jsonb,
  'an update shows what changed, a private field without its values, and leaves out updated_at'
);
select ok(
  (select subject_name = 'Ivy Zq'
      and changes -> 0 -> 'fields' @> '[{"name": "email", "private": true}]'
      and position('ivy-zq@example.com' in changes::text) = 0
   from public.admin_audit_events(p_event_id => '00000000-0000-0000-0000-0000ae00e106')),
  'an invitation shows the invitee''s name but not their email'
);
select is(
  (select count(*)::int from public.admin_audit_events(p_event_id => '00000000-0000-0000-0000-0000ae00e105')),
  1,
  'one event can be read by its ID'
);
select is_empty(
  $$select * from public.admin_audit_events(p_event_id => '00000000-0000-0000-0000-0000ae00dead')$$,
  'an unknown ID gives nothing'
);
reset role;

-- The real thing: an administrator adds a badge type and criterion, a farm
-- answers and submits, a reviewer approves, which issues the badge, and the
-- farm confirms a volunteer, which credits their tokens. It's all one
-- transaction here; in the app each step is its own. SQL's own steps clear
-- the sign-in first, so they have no user.
select set_config('request.jwt.claims', '', true);
insert into public.farms (id, profile_id, farm_name, address_street, address_city, address_state, address_zip, setup_at, approval_status) values
  ('00000000-0000-0000-0000-0000ae00fa01', '00000000-0000-0000-0000-0000ae00f001', 'Zq Real Farm', '1 Road', 'Salinas', 'California', '93901', now(), true);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000ae00a001", "role": "authenticated"}', true);
select set_config('ae.type', public.save_badge_type(null, 'Zq Badge', null, 'soil', 12)::text, true);
select set_config('ae.criterion', public.save_criterion(
  null, current_setting('ae.type')::uuid, 'Zq Criterion', null, 'Show how',
  '[{"label": "What you did", "field_type": "text"}]')::text, true);
select public.set_criterion_active(current_setting('ae.criterion')::uuid, true);
select public.set_badge_type_active(current_setting('ae.type')::uuid, true);
reset role;

select set_config('ae.field', (select id::text from public.evidence_fields where criteria_id = current_setting('ae.criterion')::uuid), true);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000ae00f001", "role": "authenticated"}', true);
with submission as (
  insert into public.evidence_submissions (farm_id, criteria_id)
  values ('00000000-0000-0000-0000-0000ae00fa01', current_setting('ae.criterion')::uuid)
  returning id
)
select set_config('ae.submission', id::text, true) from submission;
insert into public.evidence_submission_fields (evidence_submission_id, evidence_field_id, text_value)
values (current_setting('ae.submission')::uuid, current_setting('ae.field')::uuid, 'Planted cover crops');
select public.submit_evidence(current_setting('ae.submission')::uuid);
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000ae00e001", "role": "authenticated"}', true);
select public.start_review(current_setting('ae.submission')::uuid);
select public.record_review_decision(current_setting('ae.submission')::uuid, 'approved', 'Meets the rubric.');
reset role;

select set_config('request.jwt.claims', '', true);
alter table public.volunteer_opportunities disable trigger volunteer_opportunities_check;
insert into public.volunteer_opportunities (id, farm_id, title, capacity, start_at, end_at, token_amt) values
  ('00000000-0000-0000-0000-0000ae000001', '00000000-0000-0000-0000-0000ae00fa01', 'Zq Harvest', 5, now() - interval '3 hours', now() - interval '1 hour', 10);
alter table public.volunteer_opportunities enable trigger volunteer_opportunities_check;
insert into public.volunteer_signups (id, volunteer_opportunity_id, profile_id, status) values
  ('00000000-0000-0000-0000-0000ae005001', '00000000-0000-0000-0000-0000ae000001', '00000000-0000-0000-0000-0000ae00b001', 'signed_up');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000ae00f001", "role": "authenticated"}', true);
select public.verify_volunteer_completion('00000000-0000-0000-0000-0000ae005001', 'complete');

-- Back to the administrator, reading only this transaction's changes.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000ae00a001", "role": "authenticated"}', true);

select results_eq(
  $$select e.actor_name, e.subject_name, e.farm_name, c ->> 'table', c ->> 'action'
    from public.admin_audit_events(p_types => array['evidence'], p_search => 'zq', p_from => now()) e
    cross join lateral jsonb_array_elements(e.changes) with ordinality as x(c, n)
    order by x.n$$,
  $$values
    ('Fay Zq Farmer', 'Zq Criterion', 'Zq Real Farm', 'evidence_submissions', 'create'),
    ('Fay Zq Farmer', 'Zq Criterion', 'Zq Real Farm', 'evidence_submission_fields', 'create'),
    ('Fay Zq Farmer', 'Zq Criterion', 'Zq Real Farm', 'evidence_submissions', 'update')$$,
  'a farm''s draft, answer, and submission of one criterion are one evidence event, named for the criterion and farm'
);
select ok(
  (select e.changes -> 1 ->> 'label' = 'What you did'
      and e.changes -> 1 -> 'fields' @> '[{"name": "text_value", "private": true}]'
      and position('Planted cover crops' in e.changes::text) = 0
   from public.admin_audit_events(p_types => array['evidence'], p_search => 'zq', p_from => now()) e),
  'an answer is named for its field, and its text is hidden'
);
select results_eq(
  $$select e.actor_name, e.subject_name, c ->> 'table', c ->> 'action'
    from public.admin_audit_events(p_types => array['reviews'], p_search => 'zq', p_from => now()) e
    cross join lateral jsonb_array_elements(e.changes) with ordinality as x(c, n)
    order by x.n$$,
  $$values
    ('Rae Zq Reviewer', 'Zq Criterion', 'review_decisions', 'create'),
    ('Rae Zq Reviewer', 'Zq Criterion', 'review_decisions', 'update'),
    ('Rae Zq Reviewer', 'Zq Criterion', 'evidence_submissions', 'update')$$,
  'a review, with the submission status it sets, is a review event'
);
select results_eq(
  $$select e.actor_name, e.subject_name, e.farm_name, c ->> 'table', c ->> 'label'
    from public.admin_audit_events(p_types => array['badges'], p_search => 'zq', p_from => now()) e
    cross join lateral jsonb_array_elements(e.changes) with ordinality as x(c, n)
    order by x.n$$,
  $$values
    ('Rae Zq Reviewer', 'Zq Badge', 'Zq Real Farm', 'badges', null::text),
    ('Rae Zq Reviewer', 'Zq Badge', 'Zq Real Farm', 'badge_submissions', 'Zq Criterion')$$,
  'the badge it issues is its own event, by the reviewer, naming the criterion that earned it'
);
select results_eq(
  $$select actor_name, subject_name, farm_name, member_name
    from public.admin_audit_events(p_types => array['volunteering'], p_search => 'fay zq', p_from => now())$$,
  $$values ('Fay Zq Farmer', 'Zq Harvest', 'Zq Real Farm', 'Max Zq Member')$$,
  'confirming a volunteer is a volunteering event, naming the opportunity, farm, and volunteer'
);
select results_eq(
  $$select actor_name, subject_name, member_name, changes -> 0 -> 'fields' @> '[{"name": "amount", "new": 10}]'
    from public.admin_audit_events(p_types => array['tokens'], p_search => 'max zq', p_from => now())$$,
  $$values ('Fay Zq Farmer', 'Zq Harvest', 'Max Zq Member', true)$$,
  'and the credit it gives is a token event, with its amount, found by the volunteer''s name'
);
select results_eq(
  $$select subject_kind, jsonb_array_length(changes)
    from public.admin_audit_events(p_types => array['criteria'], p_search => 'zq', p_from => now())
    order by subject_kind$$,
  $$values ('badge_type', 2), ('criterion', 3)$$,
  'a badge type and a criterion with its field are criteria events'
);
reset role;

select * from finish();
rollback;
