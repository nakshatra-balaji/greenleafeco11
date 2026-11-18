-- Approving reviewers on badges and the history of manual status changes
-- (iteration plan 4B and 4C; decisions 2026-11-17): each link's reviewer,
-- who reads their names, public verification naming nobody, expiring a badge
-- early, revoking recording its administrator, the history kept append-only,
-- and approvals from before an early expiry no longer counting.
-- now() is fixed for the whole test, so earlier events are moved into the
-- past by hand where time has to pass, with triggers off for that step.
begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000196a1', 'br-farm@example.com', '{"name": "Badge Farmer", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000196a2', 'br-other@example.com', '{"name": "Other Farmer", "role": "farm", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000196e1', 'br-rita@example.com', '{"name": "Rita Reviewer", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000196e2', 'br-sam@example.com', '{"name": "Sam Reviewer", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000196d1', 'br-admin@example.com', '{"name": "Ada Admin", "role": "community_member", "consent_version": "v1"}'),
  ('00000000-0000-0000-0000-0000000196b1', 'br-member@example.com', '{"name": "Member", "role": "community_member", "consent_version": "v1"}');
update public.profiles set role = 'reviewer' where id in ('00000000-0000-0000-0000-0000000196e1', '00000000-0000-0000-0000-0000000196e2');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000196d1';
insert into public.farms (id, profile_id, farm_name) values
  ('00000000-0000-0000-0000-000000196f01', '00000000-0000-0000-0000-0000000196a1', 'Badge Farm'),
  ('00000000-0000-0000-0000-000000196f02', '00000000-0000-0000-0000-0000000196a2', 'Other Farm');
update public.farms set approval_status = true;

-- A badge type of the test's own with two criteria.
insert into public.badge_types (id, name, icon, position) values
  ('00000000-0000-0000-0000-000000196701', 'Test type', 'soil', 9101);
insert into public.criteria (id, name, active, version, badge_type_id) values
  ('00000000-0000-0000-0000-000000196c01', 'Cover crops', true, 1, '00000000-0000-0000-0000-000000196701'),
  ('00000000-0000-0000-0000-000000196c02', 'Compost', true, 1, '00000000-0000-0000-0000-000000196701');
insert into public.evidence_submissions (id, farm_id, criteria_id, status, submitted_at, criteria_version) values
  ('00000000-0000-0000-0000-000000196501', '00000000-0000-0000-0000-000000196f01', '00000000-0000-0000-0000-000000196c01', 'submitted', now(), 1),
  ('00000000-0000-0000-0000-000000196502', '00000000-0000-0000-0000-000000196f01', '00000000-0000-0000-0000-000000196c02', 'submitted', now(), 1);

-- Two reviewers each approve one criterion; the second approval issues it.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000196e1"}', true);
select public.start_review('00000000-0000-0000-0000-000000196501');
select public.record_review_decision('00000000-0000-0000-0000-000000196501', 'approved', 'Meets the rubric.');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000196e2"}', true);
select public.start_review('00000000-0000-0000-0000-000000196502');
select public.record_review_decision('00000000-0000-0000-0000-000000196502', 'approved', 'Meets the rubric.');
reset role;
select set_config('br.badge', (select id::text from public.badges where farm_id = '00000000-0000-0000-0000-000000196f01'), true);
select set_config('br.public', (select public_id::text from public.badges where farm_id = '00000000-0000-0000-0000-000000196f01'), true);

-- 4B: each link records its approving review.
select is(
  (select string_agg(r.name || ':' || (bs.approved_at = d.submitted_at) || ':' || (bs.review_decision_id = d.id), ', ' order by r.name)
   from public.badge_submissions bs
   join public.profiles r on r.id = bs.approved_by
   join public.review_decisions d on d.evidence_submission_id = bs.evidence_submission_id and d.decision = 'approved'
   where bs.badge_id = current_setting('br.badge')::uuid),
  'Rita Reviewer:true:true, Sam Reviewer:true:true',
  'the issued badge records each criterion''s approving reviewer, when, and the review'
);
update public.badge_submissions set approved_by = '00000000-0000-0000-0000-0000000196d1'
where badge_id = current_setting('br.badge')::uuid and evidence_submission_id = '00000000-0000-0000-0000-000000196501';
select is(
  (select approved_by from public.badge_submissions where evidence_submission_id = '00000000-0000-0000-0000-000000196501'),
  '00000000-0000-0000-0000-0000000196e1'::uuid, 'even by SQL, a link''s reviewer always comes from its review'
);

-- Who reads the reviewers' names.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000196a1"}', true);
select is(
  (select string_agg(criterion_name || ' v' || criteria_version || ' by ' || reviewer_name, ', ' order by criterion_name)
   from public.badge_approvals(current_setting('br.public')::uuid)),
  'Compost v1 by Sam Reviewer, Cover crops v1 by Rita Reviewer', 'the farm reads each criterion''s approving reviewer on its badge'
);
select ok((select bool_and(approved_at is not null) from public.badge_approvals(current_setting('br.public')::uuid)), 'with when each approved it');
select throws_ok($$select approved_by from public.badge_submissions$$, '42501', null, 'but not the reviewers'' IDs directly');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000196d1"}', true);
select is((select count(*)::integer from public.badge_approvals(current_setting('br.public')::uuid)), 2, 'an administrator reads them');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000196a2"}', true);
select throws_ok($$select * from public.badge_approvals(current_setting('br.public')::uuid)$$, '42501', null, 'another farm can''t');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000196e1"}', true);
select throws_ok($$select * from public.badge_approvals(current_setting('br.public')::uuid)$$, '42501', null, 'nor can a reviewer');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000196b1"}', true);
select throws_ok($$select * from public.badge_approvals(current_setting('br.public')::uuid)$$, '42501', null, 'nor a community member');
reset role;
set local role anon;
select throws_ok($$select * from public.badge_approvals(current_setting('br.public')::uuid)$$, '42501', null, 'nor anyone signed out');
select ok(not (public.get_public_badge(current_setting('br.public')::uuid)::text ~* 'reviewer'),
  'public verification still names no reviewer');
reset role;

-- 4C: expiring early. The badge was issued a month ago, as far as the test
-- is concerned, so its expiry can move to now.
set local session_replication_role = replica;
update public.badges set granted_at = now() - interval '1 month' where id = current_setting('br.badge')::uuid;
update public.review_decisions set submitted_at = now() - interval '1 month'
where evidence_submission_id in ('00000000-0000-0000-0000-000000196501', '00000000-0000-0000-0000-000000196502');
set local session_replication_role = origin;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000196a1"}', true);
select throws_ok($$select public.expire_badge(current_setting('br.badge')::uuid, 'Done')$$, '42501', null, 'a farm can''t expire its badge');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000196e1"}', true);
select throws_ok($$select public.expire_badge(current_setting('br.badge')::uuid, 'Done')$$, '42501', null, 'nor can a reviewer');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000196d1"}', true);
select throws_ok($$select public.expire_badge(current_setting('br.badge')::uuid, '   ')$$, '22023', null, 'an administrator must give a reason');
select throws_ok($$select public.expire_badge('00000000-0000-0000-0000-000000000000', 'Done')$$, '42501', null, 'an unknown badge is refused');
select ok((select expires_at = now() and status = 'valid' from public.expire_badge(current_setting('br.badge')::uuid, '  Program rules changed.  ')),
  'an administrator expires a valid badge early: its expiry moves to now');
select is((public.get_public_badge(current_setting('br.public')::uuid)) ->> 'status', 'expired', 'so it verifies as expired');
select throws_ok($$select public.expire_badge(current_setting('br.badge')::uuid, 'Again')$$, '55000', null, 'an expired badge can''t be expired again');
select is(
  (select string_agg(from_status || '>' || to_status || ':' || reason || ':' || (changed_by = '00000000-0000-0000-0000-0000000196d1') || ':' || (effective_at = now()), ', ')
   from public.badge_status_changes where badge_id = current_setting('br.badge')::uuid),
  'valid>expired:Program rules changed.:true:true', 'the history records the change, the trimmed reason, the administrator, and when'
);
select is(
  (select string_agg(to_status || ' by ' || changed_by_name, ', ') from public.badge_status_history(current_setting('br.public')::uuid)),
  'expired by Ada Admin', 'administrators read the history with the administrator''s name'
);

-- Revoking records its administrator too, and an expired badge can still be revoked.
select ok((select status = 'revoked' from public.revoke_badge(current_setting('br.badge')::uuid, 'Misleading claims')), 'the administrator then revokes it');
select is(
  (select string_agg(from_status || '>' || to_status, ', ' order by to_status) from public.badge_status_history(current_setting('br.public')::uuid)),
  'valid>expired, expired>revoked', 'the history keeps both, the revocation from expired'
);
select throws_ok($$select public.expire_badge(current_setting('br.badge')::uuid, 'Again')$$, '55000', null, 'a revoked badge can''t be expired');

-- Who reads the history.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000196a1"}', true);
select is((select count(*)::integer from public.badge_status_changes), 0, 'the farm reads no history rows');
select throws_ok($$select * from public.badge_status_history(current_setting('br.public')::uuid)$$, '42501', null, 'nor the history function');
select throws_ok($$insert into public.badge_status_changes (badge_id, from_status, to_status, reason)
  values (current_setting('br.badge')::uuid, 'valid', 'revoked', 'Mine')$$, '42501', null, 'and nobody writes it from the app');
reset role;
set local role anon;
select throws_ok($$select * from public.badge_status_changes$$, '42501', null, 'signed out, it can''t be read');
reset role;

-- Append-only, even for the database itself.
select throws_ok($$update public.badge_status_changes set reason = 'Edited' where badge_id = current_setting('br.badge')::uuid$$,
  '55000', null, 'a history row is never changed');
select throws_ok($$delete from public.badge_status_changes where badge_id = current_setting('br.badge')::uuid$$,
  '55000', null, 'or deleted on its own');

-- After an early expiry, earlier approvals don't count (decided 2026-11-17).
-- A second badge for the other farm, expired early; its approvals are from
-- before the expiry, which is moved an hour back.
insert into public.evidence_submissions (id, farm_id, criteria_id, status, submitted_at, criteria_version) values
  ('00000000-0000-0000-0000-000000196511', '00000000-0000-0000-0000-000000196f02', '00000000-0000-0000-0000-000000196c01', 'submitted', now(), 1),
  ('00000000-0000-0000-0000-000000196512', '00000000-0000-0000-0000-000000196f02', '00000000-0000-0000-0000-000000196c02', 'submitted', now(), 1);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000196e1"}', true);
select public.start_review('00000000-0000-0000-0000-000000196511');
select public.record_review_decision('00000000-0000-0000-0000-000000196511', 'approved', 'Meets the rubric.');
select public.start_review('00000000-0000-0000-0000-000000196512');
select public.record_review_decision('00000000-0000-0000-0000-000000196512', 'approved', 'Meets the rubric.');
reset role;
select set_config('br.other', (select id::text from public.badges where farm_id = '00000000-0000-0000-0000-000000196f02'), true);
set local session_replication_role = replica;
update public.badges set granted_at = now() - interval '3 hours' where id = current_setting('br.other')::uuid;
update public.review_decisions set submitted_at = now() - interval '3 hours'
where evidence_submission_id in ('00000000-0000-0000-0000-000000196511', '00000000-0000-0000-0000-000000196512');
set local session_replication_role = origin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000196d1"}', true);
select public.expire_badge(current_setting('br.other')::uuid, 'Ended early');
reset role;
set local session_replication_role = replica;
update public.badge_status_changes set effective_at = now() - interval '1 hour' where badge_id = current_setting('br.other')::uuid;
update public.badges set expires_at = now() - interval '1 hour' where id = current_setting('br.other')::uuid;
set local session_replication_role = origin;
-- The farm resubmits the first criterion.
insert into public.evidence_submissions (id, farm_id, criteria_id, status, submitted_at, criteria_version) values
  ('00000000-0000-0000-0000-000000196513', '00000000-0000-0000-0000-000000196f02', '00000000-0000-0000-0000-000000196c01', 'submitted', now(), 1);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000196a2"}', true);
select is(
  (select count(*)::integer from jsonb_array_elements(public.my_badge_progress()) t, jsonb_array_elements(t -> 'criteria') c
   where t ->> 'id' = '00000000-0000-0000-0000-000000196701' and c ->> 'approved_submission_id' is not null),
  0, 'the farm''s progress no longer counts the approvals from before the early expiry'
);
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000196e2"}', true);
select public.start_review('00000000-0000-0000-0000-000000196513');
select public.record_review_decision('00000000-0000-0000-0000-000000196513', 'approved', 'Meets the rubric.');
reset role;
select is(
  (select count(*)::integer from public.badges where farm_id = '00000000-0000-0000-0000-000000196f02' and expires_at > now()),
  0, 'so approving one criterion again doesn''t bring the badge back'
);
select is(
  (select count(*)::integer from public.badges where farm_id = '00000000-0000-0000-0000-000000196f02'),
  1, 'the expired badge is kept'
);

-- The audit log reads a status change as part of its badge's event.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000196d1"}', true);
select ok(exists (select 1 from public.admin_audit_events(p_types => array['badges'], p_limit => 101) e,
    jsonb_array_elements(e.changes) c
  where e.subject_id = current_setting('br.badge')::uuid and e.actor_id = '00000000-0000-0000-0000-0000000196d1'
    and c ->> 'table' = 'badge_status_changes'), 'a status change is part of its badge''s event, by the administrator');
reset role;

-- Deleting the farm deletes its badges and their history.
select lives_ok($$delete from auth.users where id = '00000000-0000-0000-0000-0000000196a1'$$, 'a farm whose badge has history can be deleted');
select is((select count(*)::integer from public.badge_status_changes where badge_id = current_setting('br.badge')::uuid), 0,
  'and the history goes with its badge');

select * from finish();
rollback;
