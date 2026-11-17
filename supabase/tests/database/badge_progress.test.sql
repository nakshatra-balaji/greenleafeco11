-- my_badge_progress: what a farm sees of its progress toward each badge type
-- (docs/api.md §6.3; badges plan step 2.1): its criteria with counting
-- approvals and open submissions, its current badge, and who gets anything.
-- Issuing itself is tested in issue_badges.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

-- People: two farms, a farm account with no farm yet, and a reviewer.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000b5fa1', 'bp-farm-a@example.com', '{"name": "Farm A", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000b5fb1', 'bp-farm-b@example.com', '{"name": "Farm B", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000b5fc1', 'bp-new-farm@example.com', '{"name": "New Farm", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000b5e01', 'bp-reviewer@example.com', '{"name": "Reviewer", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-0000000b5e01';
insert into public.farms (id, profile_id, farm_name) values
  ('00000000-0000-0000-0000-00000b5f0a01', '00000000-0000-0000-0000-0000000b5fa1', 'Farm A'),
  ('00000000-0000-0000-0000-00000b5f0b01', '00000000-0000-0000-0000-0000000b5fb1', 'Farm B');
-- Only approved farms can have submissions (GLE-155).
update public.farms set approval_status = true
where id in ('00000000-0000-0000-0000-00000b5f0a01', '00000000-0000-0000-0000-00000b5f0b01');

-- Badge types of the test's own: T has active criteria Alpha and Beta and a
-- retired Gamma; T-off is inactive.
insert into public.badge_types (id, name, description, icon, position, active) values
  ('00000000-0000-0000-0000-00000b570001', 'Progress test type', 'About this badge', 'flower', 9201, true),
  ('00000000-0000-0000-0000-00000b570002', 'Progress test type, inactive', null, 'soil', 9202, false);
insert into public.criteria (id, name, active, badge_type_id) values
  ('00000000-0000-0000-0000-00000b5c0001', 'Alpha', true, '00000000-0000-0000-0000-00000b570001'),
  ('00000000-0000-0000-0000-00000b5c0002', 'Beta', true, '00000000-0000-0000-0000-00000b570001'),
  ('00000000-0000-0000-0000-00000b5c0003', 'Gamma', false, '00000000-0000-0000-0000-00000b570001'),
  ('00000000-0000-0000-0000-00000b5c0004', 'Delta', true, '00000000-0000-0000-0000-00000b570002');

-- Farm A: S1 for Alpha was approved yesterday, after an earlier rejected
-- try, S0; S2 for Beta is a draft.
insert into public.evidence_submissions (id, farm_id, criteria_id, status, submitted_at, criteria_version) values
  ('00000000-0000-0000-0000-00000b550000', '00000000-0000-0000-0000-00000b5f0a01', '00000000-0000-0000-0000-00000b5c0001', 'rejected', now() - interval '9 days', 1),
  ('00000000-0000-0000-0000-00000b550001', '00000000-0000-0000-0000-00000b5f0a01', '00000000-0000-0000-0000-00000b5c0001', 'approved', now() - interval '2 days', 1);
insert into public.evidence_submissions (id, farm_id, criteria_id) values
  ('00000000-0000-0000-0000-00000b550002', '00000000-0000-0000-0000-00000b5f0a01', '00000000-0000-0000-0000-00000b5c0002');
insert into public.review_decisions (evidence_submission_id, reviewer_id, decision, reason, submitted_at) values
  ('00000000-0000-0000-0000-00000b550000', '00000000-0000-0000-0000-0000000b5e01', 'rejected', 'Not enough', now() - interval '8 days'),
  ('00000000-0000-0000-0000-00000b550001', '00000000-0000-0000-0000-0000000b5e01', 'approved', 'Meets the rubric.', now() - interval '1 day');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000b5fa1", "role": "authenticated"}', true);

select is(
  jsonb_path_query_first(public.my_badge_progress(), '$[*] ? (@.id == "00000000-0000-0000-0000-00000b570001")'),
  '{"id": "00000000-0000-0000-0000-00000b570001", "name": "Progress test type", "description": "About this badge",
    "icon": "flower", "position": 9201, "duration_months": 12, "badge": null,
    "criteria": [
      {"id": "00000000-0000-0000-0000-00000b5c0001", "name": "Alpha",
       "approved_submission_id": "00000000-0000-0000-0000-00000b550001", "open_submission": null},
      {"id": "00000000-0000-0000-0000-00000b5c0002", "name": "Beta", "approved_submission_id": null,
       "open_submission": {"id": "00000000-0000-0000-0000-00000b550002", "status": "draft"}}
    ]}'::jsonb,
  'a farm gets the type with its active criteria in name order, its approval, and its open submission'
);
select is(
  jsonb_path_query_first(public.my_badge_progress(), '$[*] ? (@.id == "00000000-0000-0000-0000-00000b570002")'),
  null, 'inactive badge types are left out'
);
select is(
  (select jsonb_agg(e ->> 'name' order by n)
   from jsonb_array_elements(public.my_badge_progress()) with ordinality as x(e, n)
   where e ->> 'id' like 'b4d9e000-%'),
  '["Soil Health", "Cover Cropping", "No-Till", "Water Care", "Biodiversity", "Community"]'::jsonb,
  'the six badge types come in the Badges tab''s order'
);
select throws_ok(
  $$select * from public.counting_badge_approvals('00000000-0000-0000-0000-00000b5f0a01', '00000000-0000-0000-0000-00000b570001', null)$$,
  '42501', null, 'signed-in users can''t call the counting function directly'
);

-- Another farm sees only its own progress.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000b5fb1", "role": "authenticated"}', true);
select is(
  jsonb_path_query_first(public.my_badge_progress(), '$[*] ? (@.id == "00000000-0000-0000-0000-00000b570001")') -> 'criteria',
  '[{"id": "00000000-0000-0000-0000-00000b5c0001", "name": "Alpha", "approved_submission_id": null, "open_submission": null},
    {"id": "00000000-0000-0000-0000-00000b5c0002", "name": "Beta", "approved_submission_id": null, "open_submission": null}]'::jsonb,
  'a farm with no submissions sees every criterion as not started, never another farm''s'
);

-- Everyone else gets an empty list.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000b5fc1", "role": "authenticated"}', true);
select is(public.my_badge_progress(), '[]'::jsonb, 'a farm account with no farm yet gets an empty list');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000b5e01", "role": "authenticated"}', true);
select is(public.my_badge_progress(), '[]'::jsonb, 'a reviewer gets an empty list');
reset role;
set local role anon;
select throws_ok($$select public.my_badge_progress()$$, '42501', null, 'signed-out users can''t ask for badge progress');
reset role;

-- The draft is submitted, then sent back for clarification.
update public.evidence_submissions set status = 'submitted', submitted_at = now(), criteria_version = 1
where id = '00000000-0000-0000-0000-00000b550002';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000b5fa1", "role": "authenticated"}', true);
select is(
  jsonb_path_query_first(public.my_badge_progress(), '$[*] ? (@.id == "00000000-0000-0000-0000-00000b570001").criteria[1].open_submission.status'),
  '"submitted"'::jsonb, 'a submitted submission shows as open and submitted'
);
reset role;
update public.evidence_submissions set status = 'needs_clarification' where id = '00000000-0000-0000-0000-00000b550002';
set local role authenticated;
select is(
  jsonb_path_query_first(public.my_badge_progress(), '$[*] ? (@.id == "00000000-0000-0000-0000-00000b570001").criteria[1].open_submission.status'),
  '"needs_clarification"'::jsonb, 'a clarification request shows on the open submission'
);
reset role;

-- The farm's current badge: valid, then expired.
insert into public.badges (id, public_id, farm_id, badge_type_id, granted_at, expires_at) values
  ('00000000-0000-0000-0000-00000b5b0001', '00000000-0000-0000-0000-00000b5d0001', '00000000-0000-0000-0000-00000b5f0a01',
   '00000000-0000-0000-0000-00000b570001', now() - interval '1 day', now() + interval '1 year');
set local role authenticated;
select ok(
  (select b ->> 'public_id' = '00000000-0000-0000-0000-00000b5d0001' and b ->> 'status' = 'valid'
      and (b ->> 'granted_at')::timestamptz = now() - interval '1 day'
      and (b ->> 'expires_at')::timestamptz = now() + interval '1 year'
      and b - 'public_id' - 'status' - 'granted_at' - 'expires_at' = '{}'::jsonb
   from (select jsonb_path_query_first(public.my_badge_progress(), '$[*] ? (@.id == "00000000-0000-0000-0000-00000b570001").badge') as b) x),
  'a valid badge shows with its public ID and dates, and no internal ID'
);
reset role;
update public.badges set granted_at = now() - interval '13 months', expires_at = now() - interval '1 month'
where id = '00000000-0000-0000-0000-00000b5b0001';
set local role authenticated;
select is(
  jsonb_path_query_first(public.my_badge_progress(), '$[*] ? (@.id == "00000000-0000-0000-0000-00000b570001").badge.status'),
  '"expired"'::jsonb, 'a badge past its expiry date shows as expired'
);
select is(
  jsonb_path_query_first(public.my_badge_progress(), '$[*] ? (@.id == "00000000-0000-0000-0000-00000b570001").criteria[0].approved_submission_id'),
  '"00000000-0000-0000-0000-00000b550001"'::jsonb, 'an approval still within 12 months counts toward the next badge'
);
reset role;

-- An approval more than 12 months old no longer counts.
set local session_replication_role = replica;
update public.review_decisions set submitted_at = now() - interval '13 months'
where evidence_submission_id = '00000000-0000-0000-0000-00000b550001';
set local session_replication_role = origin;
set local role authenticated;
select is(
  jsonb_path_query_first(public.my_badge_progress(), '$[*] ? (@.id == "00000000-0000-0000-0000-00000b570001").criteria[0].approved_submission_id'),
  'null'::jsonb, 'an approval more than 12 months old doesn''t count'
);
reset role;

-- A revoked badge isn't shown, and approvals from before it don't count.
set local session_replication_role = replica;
update public.review_decisions set submitted_at = now() - interval '5 days'
where evidence_submission_id = '00000000-0000-0000-0000-00000b550001';
set local session_replication_role = origin;
insert into public.badges (id, farm_id, badge_type_id, granted_at, expires_at, status, revoked_at, revoked_reason) values
  ('00000000-0000-0000-0000-00000b5b0002', '00000000-0000-0000-0000-00000b5f0a01', '00000000-0000-0000-0000-00000b570001',
   now() - interval '5 days', now() + interval '1 year', 'revoked', now() - interval '1 day', 'Private reason');
set local role authenticated;
select is(
  jsonb_path_query_first(public.my_badge_progress(), '$[*] ? (@.id == "00000000-0000-0000-0000-00000b570001").badge'),
  'null'::jsonb, 'when the latest badge was revoked, no badge is shown'
);
select is(
  jsonb_path_query_first(public.my_badge_progress(), '$[*] ? (@.id == "00000000-0000-0000-0000-00000b570001").criteria[0].approved_submission_id'),
  'null'::jsonb, 'an approval from before a revocation doesn''t count'
);
select ok(
  public.my_badge_progress()::text !~* '(Private reason|b5b0002|b5f0a01)',
  'the result has no revocation reason or internal badge or farm ID'
);
reset role;

select * from finish();
rollback;
