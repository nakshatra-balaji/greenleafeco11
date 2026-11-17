-- The audit log (audit log plan step 1): no API role can reach it; every
-- table that holds user or farm data is logged; who each change is recorded
-- against, including sign-ups and invitations, which run with nobody signed
-- in; the row before and after; updates that change nothing; deleting a
-- farm's account; and append-only.
-- The whole test is one transaction, so its rows are told apart from the
-- seed's by their transaction.
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

-- No API role can reach the log.
select ok(
  not has_schema_privilege('anon', 'audit', 'usage')
    and not has_table_privilege('anon', 'audit.audit_log', 'select, insert, update, delete, truncate'),
  'anon can''t use the audit schema or its log'
);
select ok(
  not has_schema_privilege('authenticated', 'audit', 'usage')
    and not has_table_privilege('authenticated', 'audit.audit_log', 'select, insert, update, delete, truncate'),
  'nor can signed-in users'
);
select ok(
  not has_schema_privilege('service_role', 'audit', 'usage')
    and not has_table_privilege('service_role', 'audit.audit_log', 'select, insert, update, delete, truncate'),
  'nor can the secret key'
);

-- Every table but the deliberate exclusions is logged: a new table fails
-- this until it's given the trigger or added to the exclusions.
select is_empty(
  $$select c.relname::text
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      and c.relname not in ('state_time_zones')
      and not exists (
        select 1 from pg_trigger t
        where t.tgrelid = c.oid
          and t.tgfoid = 'audit.log_change'::regproc
          and t.tgenabled <> 'D'
          -- for each row, after insert, update, and delete
          and t.tgtype & 95 = 29
      )$$,
  'every public table but state_time_zones is logged after each insert, update, and delete'
);

-- Sign-ups, which Supabase makes with nobody signed in.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000a0d1f001', 'al-farm@example.com', '{"name": "Audit Farmer", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000a0d1b001', 'al-member@example.com', '{"name": "Audit Member", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000a0d1a001', 'al-admin@example.com', '{"name": "Audit Admin", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000a0d1e001', 'al-reviewer@example.com', '{"name": "Audit Reviewer", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000a0d1a001';
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-0000a0d1e001';

select is(
  (select profile_id from audit.audit_log
   where table_name = 'profiles' and action = 'create' and record_id = '00000000-0000-0000-0000-0000a0d1f001'),
  '00000000-0000-0000-0000-0000a0d1f001'::uuid,
  'a sign-up''s profile is recorded against the new account'
);
select is(
  (select profile_id from audit.audit_log
   where table_name = 'consents' and action = 'create' and new_data ->> 'profile_id' = '00000000-0000-0000-0000-0000a0d1f001'),
  '00000000-0000-0000-0000-0000a0d1f001'::uuid,
  'and so is its consent'
);
select is(
  (select profile_id from audit.audit_log
   where table_name = 'profiles' and action = 'update' and record_id = '00000000-0000-0000-0000-0000a0d1a001'),
  null,
  'a change made by SQL has no user, even straight after a sign-up'
);
select is(
  (select (old_data ->> 'role') || ' > ' || (new_data ->> 'role') from audit.audit_log
   where table_name = 'profiles' and action = 'update' and record_id = '00000000-0000-0000-0000-0000a0d1a001'),
  'community_member > admin',
  'an update keeps the row before and after'
);

-- An invitation, its invitee's account, and a re-send, as the invite
-- function does them with the secret key.
select public.prepare_invitation('al-invitee@example.com', 'reviewer', 'Ivy Invitee', '00000000-0000-0000-0000-0000a0d1a001');
insert into auth.users (id, email, raw_user_meta_data)
select '00000000-0000-0000-0000-0000a0d1c001', email, jsonb_build_object('invitation_id', id)
from public.invitations where email = 'al-invitee@example.com';
update public.invitations set expires_at = now() - interval '1 minute' where email = 'al-invitee@example.com';
select public.prepare_invitation('al-invitee@example.com', 'reviewer', 'Ivy Renamed', '00000000-0000-0000-0000-0000a0d1a001');
update public.invitations set accepted_at = now() where email = 'al-invitee@example.com';

select is(
  (select profile_id from audit.audit_log
   where table_name = 'invitations' and action = 'create' and new_data ->> 'email' = 'al-invitee@example.com'),
  '00000000-0000-0000-0000-0000a0d1a001'::uuid,
  'an invitation is recorded against the administrator who sent it'
);
select is(
  (select profile_id from audit.audit_log
   where table_name = 'profiles' and action = 'create' and record_id = '00000000-0000-0000-0000-0000a0d1c001'),
  '00000000-0000-0000-0000-0000a0d1a001'::uuid,
  'and so is the invitee''s account it creates'
);
select is(
  (select count(*)::int from audit.audit_log
   where action = 'update'
     and profile_id = '00000000-0000-0000-0000-0000a0d1a001'
     and ((table_name = 'invitations' and new_data ->> 'email' = 'al-invitee@example.com')
       or (table_name = 'profiles' and record_id = '00000000-0000-0000-0000-0000a0d1c001' and new_data ->> 'name' = 'Ivy Renamed'))),
  2,
  'a re-send records the invitation and the invitee''s profile against its sender'
);
select is(
  (select count(*)::int from audit.audit_log
   where table_name = 'invitations' and action = 'update' and profile_id is null
     and new_data ->> 'email' = 'al-invitee@example.com'),
  2,
  'the SQL changes either side of the invitation have no user'
);

-- A farm, made by SQL, approved.
insert into public.farms (id, profile_id, farm_name, address_street, address_city, address_state, address_zip, setup_at, approval_status) values
  ('00000000-0000-0000-0000-0000a0d1fa01', '00000000-0000-0000-0000-0000a0d1f001', 'Audit Farm', '1 Road', 'Salinas', 'California', '93901', now(), true);

-- A signed-in farm's own changes. The log's setting can't name someone else
-- while a user is signed in.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000a0d1f001", "role": "authenticated"}', true);
insert into public.products (farm_id, name, category, token_value)
values ('00000000-0000-0000-0000-0000a0d1fa01', 'Kale', 'vegetables', 5);
select set_config('green_leaf.actor_id', '00000000-0000-0000-0000-0000a0d1a001', true);
update public.products set token_value = 6 where name = 'Kale';
select set_config('green_leaf.actor_id', '', true);
update public.products set token_value = 6 where name = 'Kale';
delete from public.products where name = 'Kale';
reset role;

select results_eq(
  $$select action::text, profile_id, old_data ->> 'token_value', new_data ->> 'token_value'
    from audit.audit_log
    where table_name = 'products' and coalesce(new_data, old_data) ->> 'name' = 'Kale'
    order by case action when 'create' then 1 when 'update' then 2 else 3 end$$,
  $$values
    ('create', '00000000-0000-0000-0000-0000a0d1f001'::uuid, null, '5'),
    ('update', '00000000-0000-0000-0000-0000a0d1f001'::uuid, '5', '6'),
    ('delete', '00000000-0000-0000-0000-0000a0d1f001'::uuid, '6', null)$$,
  'a signed-in farm''s product is recorded as made, changed, and deleted by them, with the row before and after'
);
select ok(
  (select bool_and(record_id::text = coalesce(new_data, old_data) ->> 'id') and count(distinct record_id) = 1
   from audit.audit_log
   where table_name = 'products' and coalesce(new_data, old_data) ->> 'name' = 'Kale'),
  'each is recorded against the product''s ID'
);
select is(
  (select profile_id from audit.audit_log
   where table_name = 'products' and action = 'update' and new_data ->> 'name' = 'Kale'
     and old_data ->> 'token_value' = '5'),
  '00000000-0000-0000-0000-0000a0d1f001'::uuid,
  'the signed-in user is recorded even when the log''s setting names someone else'
);
select is(
  (select count(*)::int from audit.audit_log
   where table_name = 'products' and action = 'update' and new_data ->> 'name' = 'Kale'),
  1,
  'an update that changes nothing but updated_at isn''t recorded'
);

-- An administrator adds a badge type and its criterion, through the
-- functions, and turns both on.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000a0d1a001", "role": "authenticated"}', true);
select set_config('al.type', public.save_badge_type(null, 'Audit badge', null, 'soil', 12)::text, true);
select set_config('al.criterion', public.save_criterion(
  null, current_setting('al.type')::uuid, 'Audit criterion', null, 'Show how',
  '[{"label": "What you did", "field_type": "text"}]')::text, true);
select public.set_criterion_active(current_setting('al.criterion')::uuid, true);
select public.set_badge_type_active(current_setting('al.type')::uuid, true);
reset role;

select results_eq(
  $$select action::text, profile_id from audit.audit_log
    where table_name = 'badge_types' and record_id = current_setting('al.type')::uuid
    order by case action when 'create' then 1 else 2 end$$,
  $$values ('create', '00000000-0000-0000-0000-0000a0d1a001'::uuid), ('update', '00000000-0000-0000-0000-0000a0d1a001'::uuid)$$,
  'a badge type added and turned on through the functions is recorded against the administrator'
);
select results_eq(
  $$select table_name, action::text, profile_id from audit.audit_log
    where (table_name = 'criteria' and record_id = current_setting('al.criterion')::uuid)
       or (table_name = 'evidence_fields' and new_data ->> 'criteria_id' = current_setting('al.criterion'))
    order by table_name, case action when 'create' then 1 else 2 end$$,
  $$values
    ('criteria', 'create', '00000000-0000-0000-0000-0000a0d1a001'::uuid),
    ('criteria', 'update', '00000000-0000-0000-0000-0000a0d1a001'::uuid),
    ('evidence_fields', 'create', '00000000-0000-0000-0000-0000a0d1a001'::uuid)$$,
  'and so is its criterion, with its field'
);

-- The farm answers and submits, and a reviewer approves, which issues the
-- badge.
select set_config('al.field', (select id::text from public.evidence_fields where criteria_id = current_setting('al.criterion')::uuid), true);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000a0d1f001", "role": "authenticated"}', true);
with submission as (
  insert into public.evidence_submissions (farm_id, criteria_id)
  values ('00000000-0000-0000-0000-0000a0d1fa01', current_setting('al.criterion')::uuid)
  returning id
)
select set_config('al.submission', id::text, true) from submission;
insert into public.evidence_submission_fields (evidence_submission_id, evidence_field_id, text_value)
values (current_setting('al.submission')::uuid, current_setting('al.field')::uuid, 'Planted cover crops');
select public.submit_evidence(current_setting('al.submission')::uuid);
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000a0d1e001", "role": "authenticated"}', true);
select public.start_review(current_setting('al.submission')::uuid);
select public.record_review_decision(current_setting('al.submission')::uuid, 'approved', 'Meets the rubric.');
reset role;

select results_eq(
  $$select record_id, profile_id from audit.audit_log
    where table_name = 'evidence_submission_fields' and action = 'create'
      and new_data ->> 'evidence_field_id' = current_setting('al.field')$$,
  $$values (current_setting('al.submission')::uuid, '00000000-0000-0000-0000-0000a0d1f001'::uuid)$$,
  'an answer is recorded against its submission, by the farm'
);
select results_eq(
  $$select distinct table_name from audit.audit_log
    where profile_id = '00000000-0000-0000-0000-0000a0d1e001' and table_name not in ('profiles', 'consents')
    order by 1$$,
  $$values ('badge_submissions'), ('badges'), ('evidence_submissions'), ('review_decisions')$$,
  'a review, its submission''s new status, and the badge it issues are recorded against the reviewer'
);
select is(
  (select record_id from audit.audit_log
   where table_name = 'badge_submissions' and action = 'create'
     and new_data ->> 'evidence_submission_id' = current_setting('al.submission')),
  (select id from public.badges where farm_id = '00000000-0000-0000-0000-0000a0d1fa01'),
  'a badge''s submission link is recorded against its badge'
);

-- A volunteer the farm confirms, which credits their tokens. 4.1's rule
-- refuses a past start, so it's off for the insert only.
alter table public.volunteer_opportunities disable trigger volunteer_opportunities_check;
insert into public.volunteer_opportunities (id, farm_id, title, capacity, start_at, end_at, token_amt) values
  ('00000000-0000-0000-0000-0000a0d10001', '00000000-0000-0000-0000-0000a0d1fa01', 'Harvest day', 5, now() - interval '3 hours', now() - interval '1 hour', 10);
alter table public.volunteer_opportunities enable trigger volunteer_opportunities_check;
insert into public.volunteer_signups (id, volunteer_opportunity_id, profile_id, status) values
  ('00000000-0000-0000-0000-0000a0d15001', '00000000-0000-0000-0000-0000a0d10001', '00000000-0000-0000-0000-0000a0d1b001', 'signed_up');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000a0d1f001", "role": "authenticated"}', true);
select public.verify_volunteer_completion('00000000-0000-0000-0000-0000a0d15001', 'complete');
reset role;

select results_eq(
  $$select table_name, action::text from audit.audit_log
    where profile_id = '00000000-0000-0000-0000-0000a0d1f001'
      and table_name in ('volunteer_signups', 'token_transactions')
    order by 1$$,
  $$values ('token_transactions', 'create'), ('volunteer_signups', 'update')$$,
  'confirming a volunteer and the credit it gives are recorded against the farm'
);

select is_empty(
  $$select t from unnest(array[
      'profiles', 'consents', 'invitations', 'farms', 'products', 'criteria', 'evidence_fields',
      'evidence_submissions', 'evidence_submission_fields', 'review_decisions', 'badge_types', 'badges',
      'badge_submissions', 'volunteer_opportunities', 'volunteer_signups', 'token_transactions'
    ]) t
    where not exists (
      select 1 from audit.audit_log l
      where l.table_name = t and l.action = 'create' and l.transaction_id = pg_current_xact_id()
    )$$,
  'each of the sixteen tables recorded a create in this test'
);

-- Deleting the farm's account, by SQL, deletes its farm and everything
-- that hangs off it. The log records each removed row and keeps the rest.
select set_config('request.jwt.claims', '', true);
delete from auth.users where id = '00000000-0000-0000-0000-0000a0d1f001';

select results_eq(
  $$select distinct table_name from audit.audit_log
    where action = 'delete' and profile_id is null and transaction_id = pg_current_xact_id()
    order by 1$$,
  $$values ('badge_submissions'), ('badges'), ('consents'), ('evidence_submission_fields'),
    ('evidence_submissions'), ('farms'), ('profiles'), ('review_decisions'), ('token_transactions'),
    ('volunteer_opportunities'), ('volunteer_opportunity_terms'), ('volunteer_signups')$$,
  'deleting a farm''s account records each row it removes, with no user'
);
select ok(
  exists (select 1 from audit.audit_log
          where table_name = 'farms' and action = 'create' and record_id = '00000000-0000-0000-0000-0000a0d1fa01')
    and (select old_data ->> 'farm_name' from audit.audit_log
         where table_name = 'farms' and action = 'delete' and record_id = '00000000-0000-0000-0000-0000a0d1fa01') = 'Audit Farm',
  'a deleted farm''s earlier rows stay, and its delete keeps the farm as it was'
);

-- Append-only, even for the table's owner.
select throws_ok($$update audit.audit_log set table_name = table_name$$, '55000', null,
  'log rows can''t be changed');
select throws_ok($$delete from audit.audit_log$$, '55000', null,
  'or deleted');
select throws_ok($$truncate audit.audit_log$$, '55000', null,
  'or emptied');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000a0d1a001", "role": "authenticated"}', true);
select throws_ok($$select count(*) from audit.audit_log$$, '42501', null,
  'even an administrator can''t read the log directly');
reset role;

select * from finish();
rollback;
