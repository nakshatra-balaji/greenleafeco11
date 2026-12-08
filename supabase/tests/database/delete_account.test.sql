-- Deleting your own account (api.md §3.2; decisions 2026-12-07): only the
-- Edge Function calls it; a reviewer or administrator whose decisions must be
-- kept, and the last administrator, are refused and nothing changes; a
-- reviewer's reviews in progress are released; a farm's volunteers are told
-- its upcoming opportunities are cancelled, and those notifications outlive
-- them; everything the account owned goes; the audit log keeps who did what
-- and when, with the deleted records' data blanked down to their IDs; and the
-- log stays append-only otherwise.
begin;
create extension if not exists pgtap with schema extensions;
select plan(34);

-- No administrators but this test's, so the last-administrator rule can be
-- reached. The rule is off only while the seed's go.
alter table public.profiles disable trigger profiles_protect_last_admin;
delete from auth.users where id in (select id from public.profiles where role = 'admin');
alter table public.profiles enable trigger profiles_protect_last_admin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000de1ea001', 'da-admin1@example.com', '{"name": "Da Admin One", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000de1ea002', 'da-admin2@example.com', '{"name": "Da Admin Two", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000de1ef001', 'da-farm1@example.com', '{"name": "Da Farmer One", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000de1ef002', 'da-farm2@example.com', '{"name": "Da Farmer Two", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000de1eb001', 'da-member1@example.com', '{"name": "Da Member One", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000de1eb002', 'da-member2@example.com', '{"name": "Da Member Two", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'admin'
where id in ('00000000-0000-0000-0000-0000de1ea001', '00000000-0000-0000-0000-0000de1ea002');

-- Two reviewers, invited by Admin One and accepted.
insert into public.invitations (id, email, role, name, invited_by, expires_at) values
  ('00000000-0000-0000-0000-0000de1e1001', 'da-reviewer1@example.com', 'reviewer', 'Da Reviewer One', '00000000-0000-0000-0000-0000de1ea001', now() + interval '20 hours'),
  ('00000000-0000-0000-0000-0000de1e1002', 'da-reviewer2@example.com', 'reviewer', 'Da Reviewer Two', '00000000-0000-0000-0000-0000de1ea001', now() + interval '20 hours');
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000de1ec001', 'da-reviewer1@example.com', '{"invitation_id": "00000000-0000-0000-0000-0000de1e1001"}'),
  ('00000000-0000-0000-0000-0000de1ec002', 'da-reviewer2@example.com', '{"invitation_id": "00000000-0000-0000-0000-0000de1e1002"}');
update public.invitations set accepted_at = now()
where id in ('00000000-0000-0000-0000-0000de1e1001', '00000000-0000-0000-0000-0000de1e1002');

insert into public.farms (id, profile_id, farm_name, setup_at, approval_status, listed_status,
  address_street, address_city, address_state, address_zip, time_zone) values
  ('00000000-0000-0000-0000-0000de1efa01', '00000000-0000-0000-0000-0000de1ef001', 'Da Farm One', now(), true, true,
    '1 Harvest Lane', 'Ithaca', 'New York', '14850', 'America/New_York'),
  ('00000000-0000-0000-0000-0000de1efa02', '00000000-0000-0000-0000-0000de1ef002', 'Da Farm Two', now(), true, true,
    '2 Harvest Lane', 'Ithaca', 'New York', '14850', 'America/New_York');
insert into public.products (id, farm_id, name, category, token_value) values
  ('00000000-0000-0000-0000-0000de1e9001', '00000000-0000-0000-0000-0000de1efa01', 'Da Carrots', 'vegetables', 5);

-- A submission from each farm: Reviewer Two has Farm One's in progress, and
-- Reviewer One has finished reviewing Farm Two's.
insert into public.criteria (id, name, badge_type_id) values
  ('00000000-0000-0000-0000-0000de1ecc01', 'Da Criterion', 'b4d9e000-0000-0000-0000-000000000001');
insert into public.evidence_submissions (id, farm_id, criteria_id, status, submitted_at, criteria_version) values
  ('00000000-0000-0000-0000-0000de1ed001', '00000000-0000-0000-0000-0000de1efa01', '00000000-0000-0000-0000-0000de1ecc01', 'submitted', now(), 1),
  ('00000000-0000-0000-0000-0000de1ed002', '00000000-0000-0000-0000-0000de1efa02', '00000000-0000-0000-0000-0000de1ecc01', 'submitted', now(), 1);
insert into public.review_decisions (evidence_submission_id, reviewer_id) values
  ('00000000-0000-0000-0000-0000de1ed001', '00000000-0000-0000-0000-0000de1ec002');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000de1ec001", "role": "authenticated"}', true);
select public.start_review('00000000-0000-0000-0000-0000de1ed002');
select public.record_review_decision('00000000-0000-0000-0000-0000de1ed002', 'rejected', 'Not enough evidence.');
reset role;

-- Admin Two revokes a badge of Farm Two's.
insert into public.badges (id, farm_id, badge_type_id, granted_at, expires_at) values
  ('00000000-0000-0000-0000-0000de1eba01', '00000000-0000-0000-0000-0000de1efa02', 'b4d9e000-0000-0000-0000-000000000001',
    now(), now() + interval '1 year');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000de1ea002", "role": "authenticated"}', true);
select public.revoke_badge('00000000-0000-0000-0000-0000de1eba01', 'Misleading claims');
reset role;

-- Farm One's opportunities: one upcoming, one it cancels, one that's ended;
-- and one of Farm Two's that's ended. Ended ones skip 4.1's past-start rule.
insert into public.volunteer_opportunities (id, farm_id, title, capacity, start_at, end_at, token_amt) values
  ('00000000-0000-0000-0000-0000de1e0001', '00000000-0000-0000-0000-0000de1efa01', 'Da Upcoming', 5,
    now() + interval '10 days', now() + interval '10 days 2 hours', 10),
  ('00000000-0000-0000-0000-0000de1e0002', '00000000-0000-0000-0000-0000de1efa01', 'Da Cancelled', 5,
    now() + interval '11 days', now() + interval '11 days 2 hours', 10);
alter table public.volunteer_opportunities disable trigger volunteer_opportunities_check;
insert into public.volunteer_opportunities (id, farm_id, title, capacity, start_at, end_at, token_amt) values
  ('00000000-0000-0000-0000-0000de1e0003', '00000000-0000-0000-0000-0000de1efa01', 'Da Ended', 5,
    now() - interval '3 hours', now() - interval '1 hour', 10),
  ('00000000-0000-0000-0000-0000de1e0004', '00000000-0000-0000-0000-0000de1efa02', 'Da Two Ended', 5,
    now() - interval '3 hours', now() - interval '1 hour', 10);
alter table public.volunteer_opportunities enable trigger volunteer_opportunities_check;

-- Member One is signed up for all four; Member Two withdrew from the upcoming one.
insert into public.volunteer_signups (id, volunteer_opportunity_id, profile_id, status, cancelled_at) values
  ('00000000-0000-0000-0000-0000de1e5001', '00000000-0000-0000-0000-0000de1e0001', '00000000-0000-0000-0000-0000de1eb001', 'signed_up', null),
  ('00000000-0000-0000-0000-0000de1e5002', '00000000-0000-0000-0000-0000de1e0001', '00000000-0000-0000-0000-0000de1eb002', 'cancelled', now()),
  ('00000000-0000-0000-0000-0000de1e5003', '00000000-0000-0000-0000-0000de1e0002', '00000000-0000-0000-0000-0000de1eb001', 'signed_up', null),
  ('00000000-0000-0000-0000-0000de1e5004', '00000000-0000-0000-0000-0000de1e0003', '00000000-0000-0000-0000-0000de1eb001', 'signed_up', null),
  ('00000000-0000-0000-0000-0000de1e5005', '00000000-0000-0000-0000-0000de1e0004', '00000000-0000-0000-0000-0000de1eb001', 'signed_up', null);

-- Farm One cancels one, which notifies Member One; Farm Two confirms Member
-- One's ended one, which credits their tokens.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000de1ef001", "role": "authenticated"}', true);
select public.cancel_volunteer_opportunity('00000000-0000-0000-0000-0000de1e0002', 'Rain');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000de1ef002", "role": "authenticated"}', true);
select public.verify_volunteer_completion('00000000-0000-0000-0000-0000de1e5005', 'complete');
reset role;

-- Only the Edge Function calls it, with nobody signed in.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000de1eb001", "role": "authenticated"}', true);
select throws_ok($$select public.delete_account('00000000-0000-0000-0000-0000de1eb001')$$,
  '42501', null, 'a member can''t call it from the app, even for themselves');
reset role;
set local role anon;
select throws_ok($$select public.delete_account('00000000-0000-0000-0000-0000de1eb001')$$,
  '42501', null, 'nor anyone signed out');
reset role;
select set_config('request.jwt.claims', '', true);
select throws_ok($$select public.delete_account('00000000-0000-0000-0000-000000000000')$$,
  'P0002', 'Account not found', 'an unknown or already deleted account is reported as not found');

-- Decisions that must be kept keep the account, and nothing changes.
select throws_ok($$select public.delete_account('00000000-0000-0000-0000-0000de1ec001')$$, '55000',
  'Your review decisions are kept for accountability, so your account can''t be deleted. Ask an administrator to turn off your access instead',
  'a reviewer with a finished review decision is refused');
select ok(exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-0000de1ec001')
  and exists (select 1 from public.invitations where id = '00000000-0000-0000-0000-0000de1e1001'),
  'which keeps their profile and invitation');
select throws_ok($$select public.delete_account('00000000-0000-0000-0000-0000de1ea002')$$, '55000',
  'Your decisions as an administrator are kept for accountability, so your account can''t be deleted',
  'an administrator who changed a badge''s status is refused too');

-- A reviewer with only a review in progress.
select lives_ok($$select public.delete_account('00000000-0000-0000-0000-0000de1ec002')$$,
  'a reviewer with no finished decisions can delete their account');
select ok(not exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-0000de1ec002')
  and not exists (select 1 from public.invitations where id = '00000000-0000-0000-0000-0000de1e1002'),
  'their profile goes, and so does their invitation, with its email and name');
select ok(not exists (select 1 from public.review_decisions where evidence_submission_id = '00000000-0000-0000-0000-0000de1ed001')
  and (select status::text from public.evidence_submissions where id = '00000000-0000-0000-0000-0000de1ed001') = 'submitted',
  'their review in progress is released, so the submission is back in the queue');
select ok(
  (select count(*) > 0 and bool_and(redacted_at is not null
     and not (coalesce(old_data, '{}'::jsonb) || coalesce(new_data, '{}'::jsonb)) ?| array['email', 'name'])
   from audit.audit_log where table_name = 'invitations' and record_id = '00000000-0000-0000-0000-0000de1e1002'),
  'the log keeps their invitation''s rows, blanked: no email or name');
select ok(
  (select bool_and(profile_id = '00000000-0000-0000-0000-0000de1ec002') from audit.audit_log
   where action = 'delete'
     and record_id in ('00000000-0000-0000-0000-0000de1ec002', '00000000-0000-0000-0000-0000de1e1002')),
  'and records the deletion against them');

-- A farm.
select lives_ok($$select public.delete_account('00000000-0000-0000-0000-0000de1ef001')$$,
  'a farm can delete its account');
select ok(not exists (select 1 from public.farms where id = '00000000-0000-0000-0000-0000de1efa01')
  and not exists (select 1 from public.products where id = '00000000-0000-0000-0000-0000de1e9001')
  and not exists (select 1 from public.volunteer_opportunities where farm_id = '00000000-0000-0000-0000-0000de1efa01')
  and not exists (select 1 from public.evidence_submissions where id = '00000000-0000-0000-0000-0000de1ed001')
  and not exists (select 1 from public.volunteer_signups where volunteer_opportunity_id in (
    '00000000-0000-0000-0000-0000de1e0001', '00000000-0000-0000-0000-0000de1e0002', '00000000-0000-0000-0000-0000de1e0003')),
  'its farm, products, submissions, and opportunities with their signups go with it');
select is(
  (select count(*)::integer from public.notifications
   where profile_id = '00000000-0000-0000-0000-0000de1eb001'
     and kind = 'volunteer_opportunity_cancelled'
     and message = 'Da Farm One cancelled “Da Upcoming” when it left Green Leaf.'),
  1, 'a member signed up for its upcoming opportunity is told it''s cancelled');
select is(
  (select count(*)::integer from public.notifications
   where profile_id = '00000000-0000-0000-0000-0000de1eb001' and volunteer_opportunity_id is null),
  2, 'that and the earlier cancellation outlive their opportunities, and the ended one sends nothing');
select is((select count(*)::integer from public.notifications where profile_id = '00000000-0000-0000-0000-0000de1eb002'),
  0, 'a member who withdrew isn''t told');
select ok(
  (select count(*) > 0 and bool_and(redacted_at is not null
     and not (coalesce(old_data, '{}'::jsonb) || coalesce(new_data, '{}'::jsonb)) ? 'farm_name')
   from audit.audit_log where table_name = 'farms' and record_id = '00000000-0000-0000-0000-0000de1efa01'),
  'every log row about the farm is blanked');
select ok(
  (select old_data ->> 'id' = '00000000-0000-0000-0000-0000de1efa01'
     and old_data ->> 'profile_id' = '00000000-0000-0000-0000-0000de1ef001'
     and not old_data ?| array['contact_email', 'address_street', 'farm_name']
   from audit.audit_log
   where table_name = 'farms' and action = 'delete' and record_id = '00000000-0000-0000-0000-0000de1efa01'),
  'down to its IDs, which still say what each event was about');
select ok(
  (select count(distinct table_name) = 3 and bool_and(redacted_at is not null) from audit.audit_log
   where (table_name = 'products' and record_id = '00000000-0000-0000-0000-0000de1e9001')
      or (table_name = 'volunteer_opportunities' and record_id = '00000000-0000-0000-0000-0000de1e0001')
      or (table_name = 'volunteer_signups' and record_id = '00000000-0000-0000-0000-0000de1e5002')),
  'so are the rows about its products, opportunities, and signups, whoever made them');
select ok(
  (select bool_and(profile_id = '00000000-0000-0000-0000-0000de1ef001') from audit.audit_log
   where action = 'delete' and record_id in ('00000000-0000-0000-0000-0000de1efa01', '00000000-0000-0000-0000-0000de1e9001')),
  'the deletion is recorded against the farm''s account');
select is(
  (select new_data ->> 'farm_name' from audit.audit_log
   where table_name = 'farms' and action = 'create' and record_id = '00000000-0000-0000-0000-0000de1efa02'),
  'Da Farm Two', 'rows about records that weren''t deleted keep their data');
select ok(
  exists (select 1 from audit.audit_log
          where table_name = 'notifications' and action = 'create' and redacted_at is null
            and new_data ->> 'message' like '%when it left Green Leaf.'),
  'including the members'' new notifications');

-- A member.
select lives_ok($$select public.delete_account('00000000-0000-0000-0000-0000de1eb001')$$,
  'a member can delete their account');
select ok(not exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-0000de1eb001')
  and not exists (select 1 from public.consents where profile_id = '00000000-0000-0000-0000-0000de1eb001')
  and not exists (select 1 from public.volunteer_signups where profile_id = '00000000-0000-0000-0000-0000de1eb001')
  and not exists (select 1 from public.token_transactions where profile_id = '00000000-0000-0000-0000-0000de1eb001')
  and not exists (select 1 from public.notifications where profile_id = '00000000-0000-0000-0000-0000de1eb001'),
  'their consent, signups, token history, and notifications go with them');
select ok(
  (select bool_and(redacted_at is not null) and bool_or(profile_id = '00000000-0000-0000-0000-0000de1ef002')
   from audit.audit_log where table_name = 'volunteer_signups' and record_id = '00000000-0000-0000-0000-0000de1e5005'),
  'the log''s rows about their signup are blanked, including the farm confirming it');
select ok(
  (select count(*) > 0 and bool_and(redacted_at is not null) from audit.audit_log
   where table_name = 'token_transactions'
     and coalesce(new_data, old_data) ->> 'profile_id' = '00000000-0000-0000-0000-0000de1eb001'),
  'and about their tokens');
select ok(
  (select new_data ->> 'title' = 'Da Two Ended' and redacted_at is null from audit.audit_log
   where table_name = 'volunteer_opportunities' and action = 'create' and record_id = '00000000-0000-0000-0000-0000de1e0004'),
  'while the other farm''s opportunity keeps its rows');

-- Administrators.
select lives_ok($$select public.delete_account('00000000-0000-0000-0000-0000de1ea001')$$,
  'an administrator with no decisions to keep can delete their account while another remains');
select ok(exists (select 1 from public.invitations
                  where id = '00000000-0000-0000-0000-0000de1e1001' and invited_by is null),
  'the invitations they sent stay, without them');
select throws_ok($$select public.delete_account('00000000-0000-0000-0000-0000de1ea002')$$, '55000',
  'You''re the only administrator, so your account can''t be deleted. Invite another administrator first',
  'the last administrator can''t');

-- Otherwise the log is still append-only, even for the table's owner.
select throws_ok($$update audit.audit_log set table_name = table_name$$, '55000', 'The audit log is append-only',
  'log rows still can''t be changed');
select set_config('green_leaf.audit_redaction', 'on', true);
select throws_ok($$update audit.audit_log set table_name = 'profiles', redacted_at = now() where redacted_at is null$$,
  '55000', 'The audit log is append-only', 'even while blanking, nothing else in a row can change');
select throws_ok($$update audit.audit_log set redacted_at = now() where redacted_at is not null$$,
  '55000', 'The audit log is append-only', 'and a row is blanked only once');
select throws_ok($$delete from audit.audit_log$$, '55000', 'The audit log is append-only',
  'and rows still can''t be deleted');
select set_config('green_leaf.audit_redaction', '', true);

select * from finish();
rollback;
