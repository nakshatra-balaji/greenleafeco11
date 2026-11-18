-- Administrators saving criteria and turning them on or off (admin and
-- volunteering plan entry 2.1): who can, the rules, editing only until a farm
-- starts a submission, and what turning a criterion off does.
begin;
create extension if not exists pgtap with schema extensions;
select plan(41);

insert into auth.users(id, email, raw_user_meta_data) values
('00000000-0000-0000-0000-000000171a01', 'cm-admin@example.com', '{"name":"Admin", "role":"community_member", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000171a02', 'cm-reviewer@example.com', '{"name":"Riley", "role":"community_member", "consent_version":"v1"}'),
('00000000-0000-0000-0000-000000171a03', 'cm-farm@example.com', '{"name":"Farmer", "role":"farm", "consent_version":"v1"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000171a01';
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-000000171a02';
insert into public.farms (id, profile_id, farm_name, address_street, address_city, address_state, address_zip, setup_at, approval_status) values
('00000000-0000-0000-0000-000000171f01', '00000000-0000-0000-0000-000000171a03', 'Criteria Farm', '1 Road', 'Salinas', 'California', '93901', now(), true);

-- No-Till, a badge type from the badge tables migration.
create function public.test_save(p_id uuid, p_name text, p_rubric text, p_fields jsonb,
  p_badge_type uuid default 'b4d9e000-0000-0000-0000-000000000003')
returns uuid language sql as $$
  select public.save_criterion(p_id, p_badge_type, p_name, ' Show the strips. ', p_rubric, p_fields);
$$;
grant execute on function public.test_save(uuid, text, text, jsonb, uuid) to authenticated;

set local role authenticated;

-- Who can save or turn criteria on.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000171a02"}', true);
select throws_ok($$select public.test_save(null, 'Cover strips', null, '[]')$$, '42501', null, 'a reviewer can''t save a criterion');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000171a03"}', true);
select throws_ok($$select public.test_save(null, 'Cover strips', null, '[]')$$, '42501', null, 'nor can a farm');
reset role;
set local role anon;
select throws_ok($$select public.save_criterion(null, 'b4d9e000-0000-0000-0000-000000000003', 'x', null, null, '[]')$$, '42501', null, 'nor anyone signed out');
reset role;

-- A new criterion is a draft.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000171a01"}', true);
select set_config('cm.id', public.test_save(null, '  Cover strips  ', null,
  '[{"label":" Photo of the strips ","field_type":"image","help_text":"  "},{"label":"Planting date","field_type":"date","required":false,"help_text":"When you seeded them."}]')::text, true);
select ok((select not active and name = 'Cover strips' and description = 'Show the strips.' and rubric is null and version = 1 and not has_submissions
  from public.admin_criteria(current_setting('cm.id')::uuid)), 'an administrator adds a criterion, inactive as a draft, trimmed');
select is((select fields from public.admin_criteria(current_setting('cm.id')::uuid)) #>> '{0,label}', 'Photo of the strips', 'its fields are saved in order');
select ok((select (fields #>> '{0,position}')::int = 0 and (fields #>> '{0,required}')::boolean and fields #>> '{0,help_text}' is null
  and (fields #>> '{1,position}')::int = 1 and not (fields #>> '{1,required}')::boolean
  from public.admin_criteria(current_setting('cm.id')::uuid)), 'with positions from the list, required by default, and blank help text left empty');

-- The rules.
select throws_ok($$select public.test_save(null, '   ', null, '[]')$$, '23514', null, 'the name isn''t blank');
select throws_ok($$select public.test_save(null, 'X', null, '[{"label":"  ","field_type":"text"}]')$$, '23514', null, 'nor is a field''s label');
select throws_ok($$select public.test_save(null, 'X', null, '[{"label":"Notes"}]')$$, '22023', null, 'a field needs a type');
select throws_ok($$select public.test_save(null, 'X', null, '[{"label":"Notes","field_type":"video"}]')$$, '22P02', null, 'from the four types');
select throws_ok($$select public.test_save(null, 'X', null, '{"label":"Notes"}')$$, '22023', null, 'the fields are a list');
select throws_ok($$select public.test_save(null, 'X', null, '[]', '00000000-0000-0000-0000-000000000000')$$, '22023', null, 'the badge type exists');

-- Editing a draft replaces its details and fields; the version stays.
select lives_ok($$select public.test_save(current_setting('cm.id')::uuid, 'Cover strips between rows', null,
  '[{"label":"Photo of the strips","field_type":"image"}]', 'b4d9e000-0000-0000-0000-000000000002')$$, 'an administrator edits a draft');
select ok((select name = 'Cover strips between rows' and badge_type_id = 'b4d9e000-0000-0000-0000-000000000002' and jsonb_array_length(fields) = 1
  and version = 1 from public.admin_criteria(current_setting('cm.id')::uuid)), 'with a new name, badge type, and fields, and the same version');

-- Turning it on.
select throws_ok($$select public.set_criterion_active(current_setting('cm.id')::uuid, true)$$, '22023', 'Add a rubric before turning this criterion on',
  'turning it on needs a rubric');
select public.test_save(current_setting('cm.id')::uuid, 'Cover strips between rows', 'Approve if the photo shows living cover.', '[]');
select throws_ok($$select public.set_criterion_active(current_setting('cm.id')::uuid, true)$$, '22023', 'Add at least one evidence field before turning this criterion on',
  'and at least one evidence field');
select public.test_save(current_setting('cm.id')::uuid, 'Cover strips between rows', 'Approve if the photo shows living cover.',
  '[{"label":"What you planted","field_type":"text"}]', 'b4d9e000-0000-0000-0000-000000000003');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000171a03"}', true);
select is((select count(*)::integer from public.criteria where id = current_setting('cm.id')::uuid), 0, 'a farm can''t see a draft');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000171a01"}', true);
select public.set_criterion_active(current_setting('cm.id')::uuid, true);
select ok((select active from public.criteria where id = current_setting('cm.id')::uuid), 'with both, the administrator turns it on');
select ok((select active and version = 1 from public.criteria where id = public.set_criterion_active(current_setting('cm.id')::uuid, true)),
  'turning it on again changes nothing, and the version stays');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000171a03"}', true);
select is((select count(*)::integer from public.criteria where id = current_setting('cm.id')::uuid), 1, 'farms now see it');
select ok(public.my_badge_progress()::text like '%What you planted%' or public.my_badge_progress()::text like '%Cover strips between rows%',
  'and it counts toward its badge type');

-- An active criterion keeps what turning it on needs.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000171a01"}', true);
select throws_ok($$select public.test_save(current_setting('cm.id')::uuid, 'Cover strips between rows', '  ', '[{"label":"What you planted","field_type":"text"}]')$$,
  '22023', null, 'an active criterion can''t lose its rubric');
select throws_ok($$select public.test_save(current_setting('cm.id')::uuid, 'Cover strips between rows', 'Approve if the photo shows living cover.', '[]')$$,
  '22023', null, 'or all its fields');
select lives_ok($$select public.test_save(current_setting('cm.id')::uuid, 'Cover strips between rows', 'Approve if the photo shows living cover.',
  '[{"label":"What you planted, and where","field_type":"text"}]')$$, 'but it can still be edited while no farm has started a submission');

-- Once a farm starts a submission, it can only be turned on or off.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000171a03"}', true);
insert into public.evidence_submissions (farm_id, criteria_id) values ('00000000-0000-0000-0000-000000171f01', current_setting('cm.id')::uuid);
select set_config('cm.draft', (select id::text from public.evidence_submissions where criteria_id = current_setting('cm.id')::uuid), true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000171a01"}', true);
select ok((select has_submissions from public.admin_criteria(current_setting('cm.id')::uuid)), 'a farm''s draft counts as a submission');
select throws_ok($$select public.test_save(current_setting('cm.id')::uuid, 'Renamed', 'Approve if the photo shows living cover.',
  '[{"label":"What you planted, and where","field_type":"text"}]')$$, '55000', null, 'so the criterion can''t be edited');

-- A second farm submission, sent for review, to see what turning off keeps.
reset role;
insert into auth.users(id, email, raw_user_meta_data) values
('00000000-0000-0000-0000-000000171a04', 'cm-farm2@example.com', '{"name":"Second", "role":"farm", "consent_version":"v1"}');
insert into public.farms (id, profile_id, farm_name, address_street, address_city, address_state, address_zip, setup_at, approval_status) values
('00000000-0000-0000-0000-000000171f02', '00000000-0000-0000-0000-000000171a04', 'Second Farm', '2 Road', 'Ames', 'Iowa', '50010', now(), true);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000171a04"}', true);
insert into public.evidence_submissions (farm_id, criteria_id) values ('00000000-0000-0000-0000-000000171f02', current_setting('cm.id')::uuid);
select set_config('cm.sent', (select id::text from public.evidence_submissions where criteria_id = current_setting('cm.id')::uuid), true);
insert into public.evidence_submission_fields (evidence_submission_id, evidence_field_id, text_value)
select current_setting('cm.sent')::uuid, f.id, 'Rye and clover in every row.' from public.evidence_fields f where f.criteria_id = current_setting('cm.id')::uuid;
select is((public.submit_evidence(current_setting('cm.sent')::uuid)).status, 'submitted', 'another farm sends one for review');

-- Turning it off.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000171a01"}', true);
select public.set_criterion_active(current_setting('cm.id')::uuid, false);
select ok((select not active from public.criteria where id = current_setting('cm.id')::uuid),
  'the administrator turns it off, though farms have submitted');
select ok((select not active and has_submissions from public.admin_criteria(current_setting('cm.id')::uuid)), 'it''s listed as inactive, not a draft');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000171a03"}', true);
select is((select count(*)::integer from public.evidence_submissions where id = current_setting('cm.draft')::uuid), 1, 'the farm''s draft stays');
select throws_ok($$select public.submit_evidence(current_setting('cm.draft')::uuid)$$, '55000', null, 'but can''t be submitted');
select ok(public.my_badge_progress()::text not like '%Cover strips between rows%', 'and the criterion no longer counts toward its badge');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000171a02"}', true);
select is((public.start_review(current_setting('cm.sent')::uuid)).decision, 'in_progress', 'a submission waiting for review can still be reviewed');
select is((public.record_review_decision(current_setting('cm.sent')::uuid, 'approved', 'Meets the rubric.')).decision, 'approved', 'and decided');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000171a04"}', true);
select is((select count(*)::integer from public.badges b join public.farms f on f.id = b.farm_id where f.profile_id = '00000000-0000-0000-0000-000000171a04'
  and b.badge_type_id = 'b4d9e000-0000-0000-0000-000000000003'), 0, 'the approval doesn''t earn the badge');

-- On again, with submissions: turning on and off is always allowed.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000171a01"}', true);
select public.set_criterion_active(current_setting('cm.id')::uuid, true);
select ok((select active from public.criteria where id = current_setting('cm.id')::uuid), 'it can be turned back on');
select throws_ok($$select public.set_criterion_active('00000000-0000-0000-0000-000000000000', true)$$, '42501', null, 'an unknown criterion is refused');

-- Who reads the administrator's list.
select public.test_save(null, 'Another draft', null, '[]');
select ok((select count(*) > 0 and bool_or(not active) from public.admin_criteria()), 'the administrator''s list has every criterion, inactive ones too');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000171a02"}', true);
select throws_ok($$select * from public.admin_criteria()$$, '42501', null, 'a reviewer can''t read the administrator''s list');
select throws_ok($$select public.set_criterion_active(current_setting('cm.id')::uuid, false)$$, '42501', null, 'or turn a criterion off');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000171a03"}', true);
select throws_ok($$insert into public.criteria (badge_type_id, name) values ('b4d9e000-0000-0000-0000-000000000003', 'Sneaky')$$, '42501', null,
  'nobody writes criteria directly');

reset role;
select * from finish();
rollback;
