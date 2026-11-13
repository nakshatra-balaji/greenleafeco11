-- Local test accounts, loaded after the migrations on every `npx supabase db reset`.
-- Every account's password is `password123`. For local development only; never
-- run this against a hosted project. The accounts are listed in
-- docs/dev-env-setup.md.
--
-- Each account goes through the same path a real one would: the first admin
-- signs up as admin, the reviewer comes from an accepted invitation, and the
-- others sign up normally, so the sign-up trigger creates their profiles.
-- Because an admin exists after seeding, first-run setup doesn't appear; use
-- `npx supabase db reset --no-seed` to try it.

-- Creates a login that can sign in with email and password. Supabase also
-- needs a matching identity row, and its token columns set to empty strings
-- rather than null.
create function pg_temp.seed_user(p_id uuid, p_email text, p_metadata jsonb)
returns void
language sql
as $$
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new,
    email_change_token_current, email_change, phone_change, phone_change_token,
    reauthentication_token
  ) values (
    '00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated',
    p_email, extensions.crypt('password123', extensions.gen_salt('bf')), now(),
    '{"provider": "email", "providers": ["email"]}', p_metadata, now(), now(),
    '', '', '', '', '', '', '', ''
  );

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), p_id, p_id::text,
    jsonb_build_object('sub', p_id::text, 'email', p_email, 'email_verified', true),
    'email', now(), now(), now()
  );
$$;

do $$
declare
  invitation_id uuid;
  farm_id uuid;
begin
  -- Administrator, through first-run setup
  perform pg_temp.seed_user('5eed0000-0000-0000-0000-000000000001', 'admin@greenleaf.test',
    '{"name": "Ada Admin", "role": "admin"}');

  -- Reviewer, through an invitation from the admin that has been accepted
  select id into invitation_id from public.prepare_invitation(
    'reviewer@greenleaf.test', 'reviewer', 'Riley Reviewer', '5eed0000-0000-0000-0000-000000000001');
  perform pg_temp.seed_user('5eed0000-0000-0000-0000-000000000002', 'reviewer@greenleaf.test',
    jsonb_build_object('invitation_id', invitation_id));
  update public.invitations set accepted_at = now() where id = invitation_id;

  -- Community member
  perform pg_temp.seed_user('5eed0000-0000-0000-0000-000000000003', 'member@greenleaf.test',
    '{"name": "Morgan Member", "role": "community_member", "consent_version": "consent-disclosures-v1"}');

  -- Farm that has finished setup: the address it would save on Location, then
  -- complete_farm_setup() as the farm itself, as the Profile step does. Its
  -- products are the ones it would add from the dashboard.
  perform pg_temp.seed_user('5eed0000-0000-0000-0000-000000000004', 'farm@greenleaf.test',
    '{"name": "Fern Farmer", "role": "farm", "consent_version": "consent-disclosures-v1"}');
  insert into public.farms (
    profile_id, farm_name, contact_person, contact_email,
    address_street, address_city, address_state, address_zip
  ) values (
    '5eed0000-0000-0000-0000-000000000004', 'Fern Valley Farm', 'Fern Farmer', 'farm@greenleaf.test',
    '1420 Meadowbrook Road', 'Salinas', 'California', '93901'
  ) returning id into farm_id;
  update public.farms set approval_status = true where id = farm_id;
  perform set_config('request.jwt.claims',
    '{"sub": "5eed0000-0000-0000-0000-000000000004", "role": "authenticated"}', true);
  perform public.complete_farm_setup('A family farm growing vegetables and herbs with cover crops.');
  perform set_config('request.jwt.claims', '', true);
  insert into public.products (farm_id, name, category, token_value) values
    (farm_id, 'Heirloom Tomatoes', 'vegetables', 5),
    (farm_id, 'Herb Bundle', 'herbs', 3),
    (farm_id, 'Maple Syrup', 'other', 12);

  -- Placeholder criteria until the client supplies the real ones. Between them
  -- they use every field type, with required and optional fields. Each
  -- belongs to one of the badge types the badge_tables migration creates:
  -- Cover Cropping, Soil Health, Water Care, and Biodiversity.
  insert into public.criteria (id, badge_type_id, name, description, rubric) values
    ('5eedc000-0000-0000-0000-000000000001', 'b4d9e000-0000-0000-0000-000000000002', 'Cover cropping (placeholder)',
     'Placeholder until the real criteria arrive. Show that you plant cover crops between cash crops.',
     'Placeholder rubric. Approve if the photos show a cover crop and the species and planting date are given.'),
    ('5eedc000-0000-0000-0000-000000000002', 'b4d9e000-0000-0000-0000-000000000001', 'Soil testing (placeholder)',
     'Placeholder until the real criteria arrive. Share a recent soil test and what it showed.',
     'Placeholder rubric. Approve if the test is from the last year and the results are summarized.'),
    ('5eedc000-0000-0000-0000-000000000003', 'b4d9e000-0000-0000-0000-000000000004', 'Water care (placeholder)',
     'Placeholder until the real criteria arrive. Describe how you conserve water.',
     'Placeholder rubric. Approve if the practice is described with an estimate of the water it saves.'),
    ('5eedc000-0000-0000-0000-000000000004', 'b4d9e000-0000-0000-0000-000000000005', 'Habitat for wildlife (placeholder)',
     'Placeholder until the real criteria arrive. Describe habitat you''ve added for pollinators or wildlife.',
     'Placeholder rubric. Approve if the habitat is described clearly.');
  insert into public.evidence_fields (id, criteria_id, label, field_type, required, position, help_text) values
    ('5eedf000-0000-0000-0000-000000000011', '5eedc000-0000-0000-0000-000000000001', 'Photo of the cover crop', 'image', true, 0, 'Up to 5 photos.'),
    ('5eedf000-0000-0000-0000-000000000012', '5eedc000-0000-0000-0000-000000000001', 'Planting date', 'date', true, 1, null),
    ('5eedf000-0000-0000-0000-000000000013', '5eedc000-0000-0000-0000-000000000001', 'Species planted', 'text', true, 2, null),
    ('5eedf000-0000-0000-0000-000000000014', '5eedc000-0000-0000-0000-000000000001', 'Seed receipt', 'file', false, 3, 'A PDF of the receipt, if you have one.'),
    ('5eedf000-0000-0000-0000-000000000021', '5eedc000-0000-0000-0000-000000000002', 'Lab report', 'file', false, 0, 'A PDF from the lab.'),
    ('5eedf000-0000-0000-0000-000000000022', '5eedc000-0000-0000-0000-000000000002', 'Test date', 'date', true, 1, null),
    ('5eedf000-0000-0000-0000-000000000023', '5eedc000-0000-0000-0000-000000000002', 'What the results showed', 'text', true, 2, null),
    ('5eedf000-0000-0000-0000-000000000031', '5eedc000-0000-0000-0000-000000000003', 'How you conserve water', 'text', true, 0, null),
    ('5eedf000-0000-0000-0000-000000000032', '5eedc000-0000-0000-0000-000000000003', 'Photo of the system', 'image', false, 1, null),
    ('5eedf000-0000-0000-0000-000000000033', '5eedc000-0000-0000-0000-000000000003', 'Date started', 'date', false, 2, null),
    ('5eedf000-0000-0000-0000-000000000041', '5eedc000-0000-0000-0000-000000000004', 'Habitat you''ve added', 'text', true, 0, null),
    ('5eedf000-0000-0000-0000-000000000042', '5eedc000-0000-0000-0000-000000000004', 'Photo of the habitat', 'image', false, 1, null);

  -- Fern Valley's evidence, one submission in each state, with past dates so
  -- screens show a history. It's written directly rather than through the
  -- submit and review functions, which would date everything now, but records
  -- what they would. No files are seeded: the draft's required photo is left
  -- for testing uploads by hand, and the other criteria's photo and PDF
  -- fields are optional. Answers are added while each submission is still a
  -- draft, as the answer rules require.
  insert into public.evidence_submissions (id, farm_id, criteria_id, summary, created_at) values
    -- A draft, started yesterday.
    ('5eed5000-0000-0000-0000-000000000001', farm_id, '5eedc000-0000-0000-0000-000000000001',
     null, now() - interval '1 day'),
    -- Rejected: the first soil-testing submission.
    ('5eed5000-0000-0000-0000-000000000002', farm_id, '5eedc000-0000-0000-0000-000000000002',
     'A soil test from September.', now() - interval '21 days'),
    -- Needs clarification.
    ('5eed5000-0000-0000-0000-000000000004', farm_id, '5eedc000-0000-0000-0000-000000000003',
     'Drip irrigation on every vegetable bed.', now() - interval '7 days'),
    -- Approved.
    ('5eed5000-0000-0000-0000-000000000005', farm_id, '5eedc000-0000-0000-0000-000000000004',
     'A native hedgerow along the north field.', now() - interval '11 days');
  insert into public.evidence_submission_fields (evidence_submission_id, evidence_field_id, text_value, date_value) values
    ('5eed5000-0000-0000-0000-000000000001', '5eedf000-0000-0000-0000-000000000012', null, '2026-10-15'),
    ('5eed5000-0000-0000-0000-000000000001', '5eedf000-0000-0000-0000-000000000013', 'Crimson clover and cereal rye', null),
    ('5eed5000-0000-0000-0000-000000000002', '5eedf000-0000-0000-0000-000000000022', null, '2026-09-12'),
    ('5eed5000-0000-0000-0000-000000000002', '5eedf000-0000-0000-0000-000000000023', 'The soil looks healthy.', null),
    ('5eed5000-0000-0000-0000-000000000004', '5eedf000-0000-0000-0000-000000000031', 'Drip lines on all vegetable beds instead of sprinklers.', null),
    ('5eed5000-0000-0000-0000-000000000004', '5eedf000-0000-0000-0000-000000000033', null, '2025-04-01'),
    ('5eed5000-0000-0000-0000-000000000005', '5eedf000-0000-0000-0000-000000000041', 'A hedgerow of native shrubs along the north field.', null);
  update public.evidence_submissions s
  set status = v.status::public.evidence_submission_status, submitted_at = v.submitted_at, criteria_version = 1
  from (values
    ('5eed5000-0000-0000-0000-000000000002'::uuid, 'rejected', now() - interval '20 days'),
    ('5eed5000-0000-0000-0000-000000000004'::uuid, 'needs_clarification', now() - interval '6 days'),
    ('5eed5000-0000-0000-0000-000000000005'::uuid, 'approved', now() - interval '10 days')
  ) as v (id, status, submitted_at)
  where s.id = v.id;
  -- Submitted and waiting for review: a new soil-testing submission, started
  -- after the first was rejected (one open submission per criterion).
  insert into public.evidence_submissions (id, farm_id, criteria_id, summary, created_at) values
    ('5eed5000-0000-0000-0000-000000000003', farm_id, '5eedc000-0000-0000-0000-000000000002',
     'An October soil test showing healthy organic matter.', now() - interval '3 days');
  insert into public.evidence_submission_fields (evidence_submission_id, evidence_field_id, text_value, date_value) values
    ('5eed5000-0000-0000-0000-000000000003', '5eedf000-0000-0000-0000-000000000022', null, '2026-10-28'),
    ('5eed5000-0000-0000-0000-000000000003', '5eedf000-0000-0000-0000-000000000023', 'Organic matter 4.2%, pH 6.5, nitrogen adequate.', null);
  update public.evidence_submissions
  set status = 'submitted', submitted_at = now() - interval '2 days', criteria_version = 1
  where id = '5eed5000-0000-0000-0000-000000000003';
  -- Riley's decisions on them. The approval is within the last week, so it
  -- counts as reviewed this week on the reviewer home.
  insert into public.review_decisions (evidence_submission_id, reviewer_id, decision, reason, created_at, submitted_at, updated_at) values
    ('5eed5000-0000-0000-0000-000000000002', '5eed0000-0000-0000-0000-000000000002', 'rejected',
     'This doesn''t say what the lab measured. Please start a new submission with the test results.',
     now() - interval '19 days', now() - interval '18 days', now() - interval '18 days'),
    ('5eed5000-0000-0000-0000-000000000004', '5eed0000-0000-0000-0000-000000000002', 'requires_clarification',
     'How much water does this save compared with before? An estimate is fine.',
     now() - interval '5 days', now() - interval '4 days', now() - interval '4 days'),
    ('5eed5000-0000-0000-0000-000000000005', '5eed0000-0000-0000-0000-000000000002', 'approved',
     null, now() - interval '3 days', now() - interval '3 days', now() - interval '3 days');

  -- Farm partway through setup: it has a farm but no address yet, so it
  -- resumes at the Location step
  perform pg_temp.seed_user('5eed0000-0000-0000-0000-000000000006', 'setupfarm@greenleaf.test',
    '{"name": "Sage Setup", "role": "farm", "consent_version": "consent-disclosures-v1"}');
  insert into public.farms (profile_id, farm_name, contact_person, contact_email)
  values ('5eed0000-0000-0000-0000-000000000006', 'Sage Hollow Farm', 'Sage Setup', 'setupfarm@greenleaf.test');

  -- Farm that hasn't created its farm yet, so it lands on the Contact step
  perform pg_temp.seed_user('5eed0000-0000-0000-0000-000000000005', 'newfarm@greenleaf.test',
    '{"name": "Noah Newfarm", "role": "farm", "consent_version": "consent-disclosures-v1"}');
end;
$$;
