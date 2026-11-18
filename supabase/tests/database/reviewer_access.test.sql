-- Turning a reviewer's access off and on (admin and volunteering plan entry
-- 8.4; decisions 2026-11-15 and 2026-11-17): only administrators, only
-- accepted reviewers; turning it off releases their reviews in progress and
-- keeps their decisions; while it's off they can't start, decide, or release
-- a review or read submissions, answers, decisions, farms, or holders;
-- turning it on restores everything; repeating either; the Users list; and
-- the audit log.
begin;
create extension if not exists pgtap with schema extensions;
select plan(37);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000204a0001', 'ra-admin@example.com', '{"name": "Ra Admin", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000204a0002', 'ra-rita@example.com', '{"name": "Ra Rita", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000204a0003', 'ra-sam@example.com', '{"name": "Ra Sam", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000204a0004', 'ra-member@example.com', '{"name": "Ra Member", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000204a0005', 'ra-farm@example.com', '{"name": "Ra Farmer", "role": "farm", "consent_version": "v1"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000204a0001';
update public.profiles set role = 'reviewer' where id in ('00000000-0000-0000-0000-0000204a0002', '00000000-0000-0000-0000-0000204a0003');
-- A reviewer still invited, whose access isn't for turning off.
insert into public.invitations (id, email, role, name, invited_by, expires_at) values
  ('00000000-0000-0000-0000-0000204b0001', 'ra-invitee@example.com', 'reviewer', 'Ra Invitee', '00000000-0000-0000-0000-0000204a0001', now() + interval '1 day');
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000204a0006', 'ra-invitee@example.com', '{"invitation_id": "00000000-0000-0000-0000-0000204b0001"}');

-- Rita has one review in progress and one finished; one submission waits.
insert into public.farms (id, profile_id, farm_name, address_city, address_state, approval_status) values
  ('00000000-0000-0000-0000-0000204f0001', '00000000-0000-0000-0000-0000204a0005', 'Ra Farm', 'Ames', 'Iowa', true);
insert into public.criteria (id, name, badge_type_id) values
  ('00000000-0000-0000-0000-0000204e0001', 'Ra Criterion', 'b4d9e000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-0000204e0002', 'Ra Criterion Two', 'b4d9e000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-0000204e0003', 'Ra Criterion Three', 'b4d9e000-0000-0000-0000-000000000001');
insert into public.evidence_submissions (id, farm_id, criteria_id, status, submitted_at, criteria_version) values
  ('00000000-0000-0000-0000-0000204d0001', '00000000-0000-0000-0000-0000204f0001', '00000000-0000-0000-0000-0000204e0001', 'submitted', now(), 1),
  ('00000000-0000-0000-0000-0000204d0002', '00000000-0000-0000-0000-0000204f0001', '00000000-0000-0000-0000-0000204e0002', 'submitted', now(), 1),
  ('00000000-0000-0000-0000-0000204d0003', '00000000-0000-0000-0000-0000204f0001', '00000000-0000-0000-0000-0000204e0003', 'approved', now() - interval '2 days', 1);
-- An answer on the waiting submission. The answer rules allow changes only
-- while it's open, so they're off for this insert.
insert into public.evidence_fields (id, criteria_id, label, field_type, required, position) values
  ('00000000-0000-0000-0000-0000204ee001', '00000000-0000-0000-0000-0000204e0002', 'Ra Statement', 'text', true, 1);
set local session_replication_role = replica;
insert into public.evidence_submission_fields (evidence_submission_id, evidence_field_id, text_value) values
  ('00000000-0000-0000-0000-0000204d0002', '00000000-0000-0000-0000-0000204ee001', 'We planted rye.');
set local session_replication_role = origin;
insert into public.review_decisions (id, evidence_submission_id, reviewer_id) values
  ('00000000-0000-0000-0000-0000204c0001', '00000000-0000-0000-0000-0000204d0001', '00000000-0000-0000-0000-0000204a0002');
insert into public.review_decisions (id, evidence_submission_id, reviewer_id, decision, reason, submitted_at) values
  ('00000000-0000-0000-0000-0000204c0003', '00000000-0000-0000-0000-0000204d0003', '00000000-0000-0000-0000-0000204a0002', 'approved', 'Meets the rubric.', now() - interval '1 day');

-- Only administrators.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000204a0003"}', true);
select throws_ok($$select * from public.set_reviewer_access('00000000-0000-0000-0000-0000204a0002', false)$$, '42501', null,
  'a reviewer can''t turn another reviewer off');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000204a0005"}', true);
select throws_ok($$select * from public.set_reviewer_access('00000000-0000-0000-0000-0000204a0002', false)$$, '42501', null, 'nor can a farm');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000204a0004"}', true);
select throws_ok($$select * from public.set_reviewer_access('00000000-0000-0000-0000-0000204a0002', false)$$, '42501', null, 'nor a member');
reset role;
set local role anon;
select throws_ok($$select * from public.set_reviewer_access('00000000-0000-0000-0000-0000204a0002', false)$$, '42501', null, 'nor anyone signed out');
reset role;

-- Only accepted reviewers.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000204a0001"}', true);
select throws_ok($$select * from public.set_reviewer_access('00000000-0000-0000-0000-000000000000', false)$$, 'P0002', null, 'an unknown account is refused');
select throws_ok($$select * from public.set_reviewer_access('00000000-0000-0000-0000-0000204a0004', false)$$, '22023', null, 'and a member''s');
select throws_ok($$select * from public.set_reviewer_access('00000000-0000-0000-0000-0000204a0001', false)$$, '22023', null, 'and an administrator''s');
select throws_ok($$select * from public.set_reviewer_access('00000000-0000-0000-0000-0000204a0006', false)$$, '55000',
  'This reviewer hasn''t accepted their invitation yet; revoke it instead', 'and a reviewer still invited, who''s revoked instead');

-- Turning access off.
select ok((select disabled_at is not null and released_reviews = 1
  from public.set_reviewer_access('00000000-0000-0000-0000-0000204a0002', false)), 'an administrator turns Rita off, releasing her one review in progress');
reset role;
select is((select count(*)::integer from public.review_decisions where id = '00000000-0000-0000-0000-0000204c0001'), 0,
  'her review in progress is gone, so the submission is back in the queue');
select is((select decision::text from public.review_decisions where id = '00000000-0000-0000-0000-0000204c0003'), 'approved',
  'and her finished decision is untouched');
select set_config('ra.off', (select disabled_at::text from public.profiles where id = '00000000-0000-0000-0000-0000204a0002'), true);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000204a0001"}', true);
select ok((select disabled_at = current_setting('ra.off')::timestamptz and released_reviews = 0
  from public.set_reviewer_access('00000000-0000-0000-0000-0000204a0002', false)), 'turning her off again changes nothing');
select is((select status from public.admin_users(p_search => 'ra-rita')), 'disabled', 'the Users list shows her as disabled');
select is((select count(*)::integer from public.admin_users(p_search => 'ra-', p_status => 'disabled')), 1, 'and filters by it');

-- While it's off, Rita can sign in and read her own profile, but nothing to review.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000204a0002"}', true);
select ok((select disabled_at is not null from public.profiles where id = '00000000-0000-0000-0000-0000204a0002'),
  'she reads that her access is off');
select throws_ok($$select public.start_review('00000000-0000-0000-0000-0000204d0002')$$, '42501',
  'Your reviewing access has been turned off', 'she can''t start a review');
select throws_ok($$select public.record_review_decision('00000000-0000-0000-0000-0000204d0002', 'approved', 'Fine')$$, '42501',
  'Your reviewing access has been turned off', 'or decide one');
select throws_ok($$select public.release_review('00000000-0000-0000-0000-0000204d0002')$$, '42501',
  'Your reviewing access has been turned off', 'or release one');
select is((select count(*)::integer from public.evidence_submissions), 0, 'she reads no submissions, so no queue');
select is((select count(*)::integer from public.evidence_submission_fields), 0, 'no answers');
select is((select count(*)::integer from public.review_decisions), 0, 'no decisions, not even her own');
select is((select count(*)::integer from public.submission_farm_details(array['00000000-0000-0000-0000-0000204d0002'::uuid])), 0, 'no farms');
select is((select count(*)::integer from public.review_holders(array['00000000-0000-0000-0000-0000204d0002'::uuid])), 0, 'and no holders');
select throws_ok($$update public.profiles set disabled_at = null where id = '00000000-0000-0000-0000-0000204a0002'$$, '42501', null,
  'and she can''t turn herself back on');

-- Other reviewers carry on, and pick up her released submission.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000204a0003"}', true);
select ok((select count(*) >= 2 from public.evidence_submissions where farm_id = '00000000-0000-0000-0000-0000204f0001'),
  'another reviewer still reads the queue');
select is((public.start_review('00000000-0000-0000-0000-0000204d0001')).reviewer_id, '00000000-0000-0000-0000-0000204a0003'::uuid,
  'and takes the review Rita had in progress');
select is((select text_value from public.evidence_submission_fields where evidence_submission_id = '00000000-0000-0000-0000-0000204d0002'),
  'We planted rye.', 'and reads the answer Rita can''t');

-- Turning access back on.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000204a0001"}', true);
select ok((select disabled_at is null and released_reviews = 0
  from public.set_reviewer_access('00000000-0000-0000-0000-0000204a0002', true)), 'an administrator turns Rita back on');
select ok((select disabled_at is null from public.set_reviewer_access('00000000-0000-0000-0000-0000204a0002', true)), 'and again changes nothing');
select is((select status from public.admin_users(p_search => 'ra-rita')), 'active', 'she''s active in the Users list');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000204a0002"}', true);
select ok((select count(*) >= 3 from public.evidence_submissions where farm_id = '00000000-0000-0000-0000-0000204f0001'),
  'she reads submissions again');
select is((select count(*)::integer from public.review_decisions where reviewer_id = '00000000-0000-0000-0000-0000204a0002'), 1,
  'and her past decision');
select is((public.start_review('00000000-0000-0000-0000-0000204d0002')).reviewer_id, '00000000-0000-0000-0000-0000204a0002'::uuid,
  'and can start a review');
reset role;

-- The audit log, and the rule on who can be turned off.
select ok(exists (select 1 from audit.audit_log
  where table_name = 'profiles' and record_id = '00000000-0000-0000-0000-0000204a0002' and action = 'update'
    and old_data ->> 'disabled_at' is null and new_data ->> 'disabled_at' is not null
    and profile_id = '00000000-0000-0000-0000-0000204a0001'), 'the audit log records turning her off against the administrator');
select ok(exists (select 1 from audit.audit_log
  where table_name = 'profiles' and record_id = '00000000-0000-0000-0000-0000204a0002' and action = 'update'
    and old_data ->> 'disabled_at' is not null and new_data ->> 'disabled_at' is null
    and profile_id = '00000000-0000-0000-0000-0000204a0001'), 'and turning her back on');
select ok(exists (select 1 from audit.audit_log
  where table_name = 'review_decisions' and record_id = '00000000-0000-0000-0000-0000204c0001' and action = 'delete'
    and profile_id = '00000000-0000-0000-0000-0000204a0001'), 'and the review it released');
select throws_ok($$update public.profiles set disabled_at = now() where id = '00000000-0000-0000-0000-0000204a0005'$$, '23514', null,
  'even by SQL, only a reviewer can be turned off');

select * from finish();
rollback;
