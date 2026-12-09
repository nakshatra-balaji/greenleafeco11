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

-- Creates a farm account whose farm has finished setup, the way the app does
-- it: the Contact step's farm, the address saved on Location, then
-- complete_farm_setup() as the farm itself, as the Profile step does. Returns
-- the farm's ID. The farm starts unapproved and unlisted.
create function pg_temp.seed_finished_farm(
  p_profile_id uuid, p_email text, p_person text, p_farm_name text,
  p_street text, p_city text, p_state text, p_zip text, p_description text
)
returns uuid
language plpgsql
as $$
declare
  farm_id uuid;
begin
  perform pg_temp.seed_user(p_profile_id, p_email,
    jsonb_build_object('name', p_person, 'role', 'farm', 'consent_version', 'consent-disclosures-v1'));
  insert into public.farms (
    profile_id, farm_name, contact_person, contact_email,
    address_street, address_city, address_state, address_zip
  ) values (p_profile_id, p_farm_name, p_person, p_email, p_street, p_city, p_state, p_zip)
  returning id into farm_id;
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub', p_profile_id, 'role', 'authenticated')::text, true);
  perform public.complete_farm_setup(p_description);
  perform set_config('request.jwt.claims', '', true);
  return farm_id;
end;
$$;

-- Approves a farm as the seeded administrator, through approve_farm(), so
-- the farm records when it was approved and by whom.
create function pg_temp.seed_approve_farm(p_farm_id uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims',
    '{"sub": "5eed0000-0000-0000-0000-000000000001", "role": "authenticated"}', true);
  perform public.approve_farm(p_farm_id);
  perform set_config('request.jwt.claims', '', true);
end;
$$;

-- Creates a farm that has finished setup, is approved, is listed, and has a
-- map point, for the Georgia farms (at the end). p_source is 'geocoded', as
-- if its address matched, or 'farm', a pin it placed itself; p_exact is
-- whether it shows its exact location. Returns the farm's ID.
create function pg_temp.seed_listed_farm(
  p_profile_id uuid, p_email text, p_person text, p_farm_name text,
  p_street text, p_city text, p_zip text, p_description text,
  p_latitude numeric, p_longitude numeric, p_source text, p_exact boolean
)
returns uuid
language plpgsql
as $$
declare
  farm_id uuid;
begin
  farm_id := pg_temp.seed_finished_farm(p_profile_id, p_email, p_person, p_farm_name,
    p_street, p_city, 'Georgia', p_zip, p_description);
  perform pg_temp.seed_approve_farm(farm_id);
  update public.farms set listed_status = true where id = farm_id;
  update public.farms
  set latitude = p_latitude, longitude = p_longitude,
      location_source = p_source::public.farm_location_source,
      location_precision = (case p_source when 'farm' then 'farm' else 'address' end)::public.farm_location_precision,
      located_at = now(),
      geocode_attempted_at = case p_source when 'geocoded' then now() end,
      show_exact_location = p_exact
  where id = farm_id;
  return farm_id;
end;
$$;

-- Gives a farm a valid badge the way Willow Creek's is written (below): an
-- approved submission for the badge type's criterion with its one required
-- answer, Riley's approval p_days_ago days ago, and the badge it completed.
-- p_n numbers the submission, the badge, and its public ID.
create function pg_temp.seed_badge(
  p_farm_id uuid, p_n integer, p_criteria_id uuid, p_badge_type_id uuid,
  p_field_id uuid, p_answer text, p_summary text, p_days_ago integer
)
returns void
language plpgsql
as $$
declare
  suffix text := lpad(p_n::text, 12, '0');
  submission_id uuid := ('5eed5000-0000-0000-0000-' || suffix)::uuid;
  badge_id uuid := ('5eedb000-0000-0000-0000-' || suffix)::uuid;
  approved_at timestamptz := now() - make_interval(days => p_days_ago);
begin
  insert into public.evidence_submissions (id, farm_id, criteria_id, summary, created_at)
  values (submission_id, p_farm_id, p_criteria_id, p_summary, approved_at - interval '3 days');
  insert into public.evidence_submission_fields (evidence_submission_id, evidence_field_id, text_value)
  values (submission_id, p_field_id, p_answer);
  update public.evidence_submissions
  set status = 'approved', submitted_at = approved_at - interval '2 days', criteria_version = 1
  where id = submission_id;
  insert into public.review_decisions (evidence_submission_id, reviewer_id, decision, reason, created_at, submitted_at, updated_at)
  values (submission_id, '5eed0000-0000-0000-0000-000000000002', 'approved',
    'Meets the rubric: the practice is described clearly.', approved_at, approved_at, approved_at);
  insert into public.badges (id, public_id, farm_id, badge_type_id, granted_at, expires_at)
  values (badge_id, ('5eedb4d9-e000-0000-0000-' || suffix)::uuid, p_farm_id, p_badge_type_id,
    approved_at, approved_at + interval '12 months');
  insert into public.badge_submissions (badge_id, evidence_submission_id)
  values (badge_id, submission_id);
end;
$$;

-- p_days days from today at p_hour o'clock, Georgia time, for the Georgia
-- farms' volunteer opportunities.
create function pg_temp.seed_eastern(p_days integer, p_hour numeric)
returns timestamptz
language sql
as $$
  select (date_trunc('day', now() at time zone 'America/New_York')
    + make_interval(days => p_days) + p_hour * interval '1 hour') at time zone 'America/New_York';
$$;

do $$
declare
  invitation_id uuid;
  farm_id uuid;
  orchard_id uuid;
  signup_id uuid;
  herbs_id uuid;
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
  -- A second one, a volunteer Fern Valley hasn't marked yet (below)
  perform pg_temp.seed_user('5eed0000-0000-0000-0000-000000000009', 'volunteer@greenleaf.test',
    '{"name": "Vic Volunteer", "role": "community_member", "consent_version": "consent-disclosures-v1"}');

  -- Fern Valley Farm: setup finished, approved by the administrator, and
  -- listed, so community members can find it. Its products are the ones it
  -- would add from the dashboard: one with a few left, and one sold out.
  farm_id := pg_temp.seed_finished_farm(
    '5eed0000-0000-0000-0000-000000000004', 'farm@greenleaf.test', 'Fern Farmer', 'Fern Valley Farm',
    '1420 Meadowbrook Road', 'Salinas', 'California', '93901',
    'A family farm growing vegetables and herbs with cover crops.');
  perform pg_temp.seed_approve_farm(farm_id);
  update public.farms set listed_status = true where id = farm_id;
  -- Its map point (farm map plan step 3). The seed's addresses aren't real,
  -- so points are set here rather than geocoded: as if its address matched,
  -- and the farm chose to show its exact location.
  update public.farms
  set latitude = 36.661200, longitude = -121.604600, location_source = 'geocoded',
      location_precision = 'address', located_at = now(), geocode_attempted_at = now(),
      show_exact_location = true
  where id = farm_id;
  insert into public.products (farm_id, name, category, token_value, description, quantity, sold_out) values
    (farm_id, 'Heirloom Tomatoes', 'vegetables', 5, 'A basket of mixed heirloom tomatoes, picked the morning you collect them.', 6, false),
    (farm_id, 'Herb Bundle', 'herbs', 3, 'Basil, thyme, and parsley from the kitchen garden.', null, false),
    (farm_id, 'Maple Syrup', 'other', 12, null, null, true);

  -- Placeholder criteria until the client supplies the real ones. Between them
  -- they use every field type, with required and optional fields. Each of
  -- the six badge types the badge_tables migration creates has one, so every
  -- badge can be earned.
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
     'Placeholder rubric. Approve if the habitat is described clearly.'),
    ('5eedc000-0000-0000-0000-000000000005', 'b4d9e000-0000-0000-0000-000000000003', 'Reduced tillage (placeholder)',
     'Placeholder until the real criteria arrive. Describe how you disturb the soil less.',
     'Placeholder rubric. Approve if the practice is described and the fields it covers are named.'),
    ('5eedc000-0000-0000-0000-000000000006', 'b4d9e000-0000-0000-0000-000000000006', 'Community involvement (placeholder)',
     'Placeholder until the real criteria arrive. Describe something your farm did with its community.',
     'Placeholder rubric. Approve if the activity and who took part are described.');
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
    ('5eedf000-0000-0000-0000-000000000042', '5eedc000-0000-0000-0000-000000000004', 'Photo of the habitat', 'image', false, 1, null),
    ('5eedf000-0000-0000-0000-000000000051', '5eedc000-0000-0000-0000-000000000005', 'How you reduce tillage', 'text', true, 0, null),
    ('5eedf000-0000-0000-0000-000000000052', '5eedc000-0000-0000-0000-000000000005', 'Date started', 'date', false, 1, null),
    ('5eedf000-0000-0000-0000-000000000053', '5eedc000-0000-0000-0000-000000000005', 'Photo of the field', 'image', false, 2, null),
    ('5eedf000-0000-0000-0000-000000000061', '5eedc000-0000-0000-0000-000000000006', 'What you did with your community', 'text', true, 0, null),
    ('5eedf000-0000-0000-0000-000000000062', '5eedc000-0000-0000-0000-000000000006', 'Date of the activity', 'date', false, 1, null);

  -- Fern Valley's evidence, one submission in each state, with past dates so
  -- screens show a history, and two older approvals behind its expired and
  -- revoked badges (below). It's written directly rather than through the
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
     'A native hedgerow along the north field.', now() - interval '11 days'),
    -- Approved 14 months ago: its No-Till badge has since expired.
    ('5eed5000-0000-0000-0000-000000000006', farm_id, '5eedc000-0000-0000-0000-000000000005',
     'Strip tillage on the vegetable fields.', now() - interval '14 months 3 days'),
    -- Approved 60 days ago: its Community badge was later revoked.
    ('5eed5000-0000-0000-0000-000000000007', farm_id, '5eedc000-0000-0000-0000-000000000006',
     'A harvest open day for neighbors.', now() - interval '62 days');
  insert into public.evidence_submission_fields (evidence_submission_id, evidence_field_id, text_value, date_value) values
    ('5eed5000-0000-0000-0000-000000000001', '5eedf000-0000-0000-0000-000000000012', null, '2026-10-15'),
    ('5eed5000-0000-0000-0000-000000000001', '5eedf000-0000-0000-0000-000000000013', 'Crimson clover and cereal rye', null),
    ('5eed5000-0000-0000-0000-000000000002', '5eedf000-0000-0000-0000-000000000022', null, '2026-09-12'),
    ('5eed5000-0000-0000-0000-000000000002', '5eedf000-0000-0000-0000-000000000023', 'The soil looks healthy.', null),
    ('5eed5000-0000-0000-0000-000000000004', '5eedf000-0000-0000-0000-000000000031', 'Drip lines on all vegetable beds instead of sprinklers.', null),
    ('5eed5000-0000-0000-0000-000000000004', '5eedf000-0000-0000-0000-000000000033', null, '2025-04-01'),
    ('5eed5000-0000-0000-0000-000000000005', '5eedf000-0000-0000-0000-000000000041', 'A hedgerow of native shrubs along the north field.', null),
    ('5eed5000-0000-0000-0000-000000000006', '5eedf000-0000-0000-0000-000000000051', 'Strip tillage on the two vegetable fields, with no fall plowing.', null),
    ('5eed5000-0000-0000-0000-000000000006', '5eedf000-0000-0000-0000-000000000052', null, '2025-03-10'),
    ('5eed5000-0000-0000-0000-000000000007', '5eedf000-0000-0000-0000-000000000061', 'An open day with farm tours for about forty neighbors.', null);
  update public.evidence_submissions s
  set status = v.status::public.evidence_submission_status, submitted_at = v.submitted_at, criteria_version = 1
  from (values
    ('5eed5000-0000-0000-0000-000000000002'::uuid, 'rejected', now() - interval '20 days'),
    ('5eed5000-0000-0000-0000-000000000004'::uuid, 'needs_clarification', now() - interval '6 days'),
    ('5eed5000-0000-0000-0000-000000000005'::uuid, 'approved', now() - interval '10 days'),
    ('5eed5000-0000-0000-0000-000000000006'::uuid, 'approved', now() - interval '14 months 2 days'),
    ('5eed5000-0000-0000-0000-000000000007'::uuid, 'approved', now() - interval '61 days')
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
     'The photos and dates show the practice in place, as the rubric asks.', now() - interval '3 days', now() - interval '3 days', now() - interval '3 days'),
    ('5eed5000-0000-0000-0000-000000000006', '5eed0000-0000-0000-0000-000000000002', 'approved',
     'Meets the rubric: the record covers the full season.', now() - interval '14 months', now() - interval '14 months', now() - interval '14 months'),
    ('5eed5000-0000-0000-0000-000000000007', '5eed0000-0000-0000-0000-000000000002', 'approved',
     'Meets the rubric: the plan and the planting record match.', now() - interval '60 days', now() - interval '60 days', now() - interval '60 days');

  -- Fern Valley's badges, one in each state a badge can verify as. Like the
  -- evidence, they're written directly, with what issuing and revoking would
  -- record: each is dated from the approval that completed its badge type and
  -- lasts the type's 12 months. The public IDs are fixed so they can be
  -- looked up on Verify a badge (docs/dev-env-setup.md).
  insert into public.badges (id, public_id, farm_id, badge_type_id, granted_at, expires_at) values
    -- Valid: Biodiversity, from the habitat approval 3 days ago.
    ('5eedb000-0000-0000-0000-000000000001', '5eedb4d9-e000-0000-0000-000000000001', farm_id,
     'b4d9e000-0000-0000-0000-000000000005', now() - interval '3 days', now() - interval '3 days' + interval '12 months'),
    -- Expired: No-Till, issued 14 months ago. Its approval is too old to
    -- count, so the farm earns it again by resubmitting.
    ('5eedb000-0000-0000-0000-000000000002', '5eedb4d9-e000-0000-0000-000000000002', farm_id,
     'b4d9e000-0000-0000-0000-000000000003', now() - interval '14 months', now() - interval '14 months' + interval '12 months'),
    -- Community, issued 60 days ago and revoked below.
    ('5eedb000-0000-0000-0000-000000000003', '5eedb4d9-e000-0000-0000-000000000003', farm_id,
     'b4d9e000-0000-0000-0000-000000000006', now() - interval '60 days', now() - interval '60 days' + interval '12 months');
  insert into public.badge_submissions (badge_id, evidence_submission_id) values
    ('5eedb000-0000-0000-0000-000000000001', '5eed5000-0000-0000-0000-000000000005'),
    ('5eedb000-0000-0000-0000-000000000002', '5eed5000-0000-0000-0000-000000000006'),
    ('5eedb000-0000-0000-0000-000000000003', '5eed5000-0000-0000-0000-000000000007');
  -- Revoked 30 days ago. The approval before it no longer counts, so the farm
  -- earns Community again by resubmitting.
  update public.badges
  set status = 'revoked', revoked_at = now() - interval '30 days',
      revoked_reason = 'Seed example: the open day could not be confirmed.'
  where id = '5eedb000-0000-0000-0000-000000000003';

  -- Willow Creek Orchard: a second approved, listed farm, in another state
  -- and with other product categories and a different badge, so farm
  -- browsing's search and filters have something to tell apart.
  orchard_id := pg_temp.seed_finished_farm(
    '5eed0000-0000-0000-0000-000000000007', 'orchard@greenleaf.test', 'Olive Orchard', 'Willow Creek Orchard',
    '88 Orchard Lane', 'Hood River', 'Oregon', '97031',
    'Apples, pears, and honey from a hillside orchard above the river.');
  perform pg_temp.seed_approve_farm(orchard_id);
  update public.farms set listed_status = true where id = orchard_id;
  -- A pin the farm placed itself, shown only approximately (the default).
  update public.farms
  set latitude = 45.689800, longitude = -121.542000, location_source = 'farm',
      location_precision = 'farm', located_at = now()
  where id = orchard_id;
  insert into public.products (farm_id, name, category, token_value) values
    (orchard_id, 'Honeycrisp Apples', 'fruits', 4),
    (orchard_id, 'Wildflower Honey', 'honey', 8),
    (orchard_id, 'Farm Eggs', 'eggs', 6);
  -- Its soil test was approved 30 days ago, which earned its Soil Health badge.
  insert into public.evidence_submissions (id, farm_id, criteria_id, summary, created_at) values
    ('5eed5000-0000-0000-0000-000000000008', orchard_id, '5eedc000-0000-0000-0000-000000000002',
     'This fall''s soil test for the main block.', now() - interval '33 days');
  insert into public.evidence_submission_fields (evidence_submission_id, evidence_field_id, text_value, date_value) values
    ('5eed5000-0000-0000-0000-000000000008', '5eedf000-0000-0000-0000-000000000022', null, '2026-09-30'),
    ('5eed5000-0000-0000-0000-000000000008', '5eedf000-0000-0000-0000-000000000023', 'Organic matter 5.1%, pH 6.3, potassium slightly low.', null);
  update public.evidence_submissions
  set status = 'approved', submitted_at = now() - interval '32 days', criteria_version = 1
  where id = '5eed5000-0000-0000-0000-000000000008';
  insert into public.review_decisions (evidence_submission_id, reviewer_id, decision, reason, created_at, submitted_at, updated_at) values
    ('5eed5000-0000-0000-0000-000000000008', '5eed0000-0000-0000-0000-000000000002', 'approved',
     'Meets the rubric: the soil test results are recent and complete.', now() - interval '30 days', now() - interval '30 days', now() - interval '30 days');
  insert into public.badges (id, public_id, farm_id, badge_type_id, granted_at, expires_at) values
    ('5eedb000-0000-0000-0000-000000000004', '5eedb4d9-e000-0000-0000-000000000004', orchard_id,
     'b4d9e000-0000-0000-0000-000000000001', now() - interval '30 days', now() - interval '30 days' + interval '12 months');
  insert into public.badge_submissions (badge_id, evidence_submission_id) values
    ('5eedb000-0000-0000-0000-000000000004', '5eed5000-0000-0000-0000-000000000008');

  -- Juniper Ridge Farm: setup finished and waiting for an administrator's
  -- approval, so it shows the waiting notice and can't submit evidence or
  -- list itself yet. It has no map point, as if its address hasn't been
  -- geocoded.
  perform pg_temp.seed_finished_farm(
    '5eed0000-0000-0000-0000-000000000008', 'pendingfarm@greenleaf.test', 'Parker Pending', 'Juniper Ridge Farm',
    '310 Cinder Road', 'Flagstaff', 'Arizona', '86001',
    'A high-desert farm growing beans, squash, and corn.');

  -- Farm partway through setup: it has a farm but no address yet, so it
  -- resumes at the Location step
  perform pg_temp.seed_user('5eed0000-0000-0000-0000-000000000006', 'setupfarm@greenleaf.test',
    '{"name": "Sage Setup", "role": "farm", "consent_version": "consent-disclosures-v1"}');
  insert into public.farms (profile_id, farm_name, contact_person, contact_email)
  values ('5eed0000-0000-0000-0000-000000000006', 'Sage Hollow Farm', 'Sage Setup', 'setupfarm@greenleaf.test');

  -- Farm that hasn't created its farm yet, so it lands on the Contact step
  perform pg_temp.seed_user('5eed0000-0000-0000-0000-000000000005', 'newfarm@greenleaf.test',
    '{"name": "Noah Newfarm", "role": "farm", "consent_version": "consent-disclosures-v1"}');

  -- Fern Valley's volunteer opportunities (admin and volunteering plan, step
  -- 7). Members join, and the farm completes a signup, through the same
  -- functions the app uses, signed in as each of them, so the credit is the
  -- one completing writes.
  --
  -- Upcoming, with two spots: Morgan has one, so one more member can join and
  -- the next is told it's full.
  insert into public.volunteer_opportunities (
    id, farm_id, title, description, capacity, start_at, end_at, token_amt,
    completion_requirements, safety_info, accessibility_features, accessibility_info
  ) values (
    '5eed0e00-0000-0000-0000-000000000001', farm_id, 'Weekend garden workday',
    'Weeding, mulching, and harvesting herbs in the kitchen garden.', 2,
    date_trunc('hour', now()) + interval '3 days', date_trunc('hour', now()) + interval '3 days 4 hours', 8,
    'Stay for the full four hours and check out at the barn.',
    'Closed-toe shoes required. Gloves and water are provided.',
    '{outdoor_terrain,moderate_physical_activity}', 'Paths are gravel. There''s a shaded rest area by the barn.'
  );
  perform set_config('request.jwt.claims',
    '{"sub": "5eed0000-0000-0000-0000-000000000003", "role": "authenticated"}', true);
  perform public.join_volunteer_opportunity('5eed0e00-0000-0000-0000-000000000001', 1);

  -- Last week's: Morgan completed it and was credited 10 tokens, and Vic is
  -- still to be marked, so the farm has a volunteer to confirm. It's posted
  -- and joined in the future, as the app requires, then moved to last week
  -- with the triggers that refuse that turned off for the move: the posting
  -- rules, terms versioning, and change notifications. The audit log still
  -- records it.
  insert into public.volunteer_opportunities (
    id, farm_id, title, description, capacity, start_at, end_at, token_amt,
    completion_requirements, safety_info, accessibility_features
  ) values (
    '5eed0e00-0000-0000-0000-000000000002', farm_id, 'Fall cover crop planting',
    'Broadcasting rye and vetch seed across the north field before the rain.', 5,
    date_trunc('hour', now()) + interval '1 day', date_trunc('hour', now()) + interval '1 day 3 hours', 10,
    'Plant your assigned rows and sign the sheet at the gate.',
    'Sun hats recommended. Seed bags weigh up to 20 pounds.',
    '{outdoor_terrain}'
  );
  select id into signup_id from public.join_volunteer_opportunity('5eed0e00-0000-0000-0000-000000000002', 1);
  perform set_config('request.jwt.claims',
    '{"sub": "5eed0000-0000-0000-0000-000000000009", "role": "authenticated"}', true);
  perform public.join_volunteer_opportunity('5eed0e00-0000-0000-0000-000000000002', 1);

  alter table public.volunteer_opportunities disable trigger volunteer_opportunities_check;
  alter table public.volunteer_opportunities disable trigger volunteer_opportunities_terms_version;
  alter table public.volunteer_opportunities disable trigger volunteer_opportunities_record_terms;
  alter table public.volunteer_opportunities disable trigger volunteer_opportunities_notify_changes;
  alter table public.volunteer_opportunity_terms disable trigger volunteer_opportunity_terms_check;
  update public.volunteer_opportunities
  set start_at = date_trunc('hour', now()) - interval '7 days',
      end_at = date_trunc('hour', now()) - interval '7 days' + interval '3 hours',
      created_at = now() - interval '12 days'
  where id = '5eed0e00-0000-0000-0000-000000000002';
  update public.volunteer_opportunity_terms
  set start_at = date_trunc('hour', now()) - interval '7 days',
      end_at = date_trunc('hour', now()) - interval '7 days' + interval '3 hours',
      created_at = now() - interval '12 days'
  where volunteer_opportunity_id = '5eed0e00-0000-0000-0000-000000000002';
  alter table public.volunteer_opportunities enable trigger volunteer_opportunities_check;
  alter table public.volunteer_opportunities enable trigger volunteer_opportunities_terms_version;
  alter table public.volunteer_opportunities enable trigger volunteer_opportunities_record_terms;
  alter table public.volunteer_opportunities enable trigger volunteer_opportunities_notify_changes;
  alter table public.volunteer_opportunity_terms enable trigger volunteer_opportunity_terms_check;
  update public.volunteer_signups
  set signed_up_at = now() - interval '10 days', terms_accepted_at = now() - interval '10 days',
      created_at = now() - interval '10 days'
  where volunteer_opportunity_id = '5eed0e00-0000-0000-0000-000000000002';

  perform set_config('request.jwt.claims',
    '{"sub": "5eed0000-0000-0000-0000-000000000004", "role": "authenticated"}', true);
  perform public.verify_volunteer_completion(signup_id, 'complete');

  -- Morgan spent 3 of those tokens on a Herb Bundle (api.md section 6.8), through
  -- the function the app uses, so Fern Valley has a redemption waiting for
  -- pickup and Morgan has 7 tokens left.
  select p.public_id into herbs_id from public.products p join public.farms f on f.id = p.farm_id
  where f.farm_name = 'Fern Valley Farm' and p.name = 'Herb Bundle';
  perform set_config('request.jwt.claims',
    '{"sub": "5eed0000-0000-0000-0000-000000000003", "role": "authenticated"}', true);
  perform public.exchange_tokens_for_product(herbs_id, 1, 3, '5eed7000-0000-0000-0000-000000000001');
  perform set_config('request.jwt.claims', '', true);
end;
$$;

-- Ten approved, listed farms around Atlanta and across north Georgia
-- (2026-12-07), so the map, the State filter, and Farms near me have a
-- cluster to show: from about 6 miles from downtown Atlanta (Decatur) to
-- about 98 (Clayton), so each Near me distance picks out a different set. Their addresses aren't real, so each has a fixed map
-- point: four exact, six approximate, two of those placed by the farm. Seven
-- have a valid badge, and nine have upcoming volunteer opportunities, at
-- Georgia times. Morgan has joined two and Vic two, which fills Red Clay's
-- dig.
do $$
declare
  peachtree_id uuid;
  river_bend_id uuid;
  red_clay_id uuid;
  cartecay_id uuid;
  etowah_id uuid;
  gold_hollow_id uuid;
  oconee_id uuid;
  tallulah_id uuid;
  sweetgum_id uuid;
  line_creek_id uuid;
begin
  peachtree_id := pg_temp.seed_listed_farm(
    '5eed0000-0000-0000-0000-000000000010', 'peachtree@greenleaf.test', 'Petra Peach', 'Peachtree Commons Urban Farm',
    '415 Commons Way', 'Decatur', '30030',
    'A one-acre urban farm two blocks from the square, growing greens, herbs, and cut flowers with our neighbors.',
    33.771200, -84.280900, 'geocoded', true);
  river_bend_id := pg_temp.seed_listed_farm(
    '5eed0000-0000-0000-0000-000000000011', 'riverbend@greenleaf.test', 'Cass Creek', 'River Bend Farm',
    '2280 River Bend Road', 'Roswell', '30075',
    'Vegetables, pastured eggs, and chickens on bottomland along the Chattahoochee River.',
    34.001500, -84.387000, 'geocoded', false);
  red_clay_id := pg_temp.seed_listed_farm(
    '5eed0000-0000-0000-0000-000000000012', 'redclay@greenleaf.test', 'Reggie Roots', 'Red Clay Roots Farm',
    '960 Red Clay Lane', 'Lawrenceville', '30045',
    'Sweet potatoes, collards, and field peas grown on Georgia red clay by a first-generation farmer.',
    33.930100, -83.955500, 'farm', false);
  cartecay_id := pg_temp.seed_listed_farm(
    '5eed0000-0000-0000-0000-000000000013', 'cartecay@greenleaf.test', 'Callie Cider', 'Cartecay Valley Orchard',
    '1755 Orchard Ridge Road', 'Ellijay', '30540',
    'A third-generation apple orchard in the mountains of Gilmer County, with cider, sourwood honey, and pick-your-own in the fall.',
    34.663000, -84.429000, 'geocoded', true);
  etowah_id := pg_temp.seed_listed_farm(
    '5eed0000-0000-0000-0000-000000000014', 'etowah@greenleaf.test', 'Dale Dairy', 'Etowah Creek Dairy',
    '3120 Creamery Road', 'Cartersville', '30120',
    'A small grass-fed dairy near the Etowah River making milk, butter, and farmstead cheese.',
    34.152000, -84.772000, 'geocoded', false);
  gold_hollow_id := pg_temp.seed_listed_farm(
    '5eed0000-0000-0000-0000-000000000015', 'goldhollow@greenleaf.test', 'Holly Hive', 'Gold Hollow Honey and Herbs',
    '48 Gold Hollow Road', 'Dahlonega', '30533',
    'Bees, medicinal herbs, and cut flowers on a hillside outside Dahlonega.',
    34.560200, -83.961100, 'geocoded', false);
  oconee_id := pg_temp.seed_listed_farm(
    '5eed0000-0000-0000-0000-000000000016', 'oconee@greenleaf.test', 'Gus Grain', 'Oconee Heritage Grains',
    '700 Mill Pond Road', 'Watkinsville', '30677',
    'Heirloom corn and wheat, stone-ground in our own mill, with eggs from free-ranging hens.',
    33.845200, -83.430100, 'geocoded', true);
  tallulah_id := pg_temp.seed_listed_farm(
    '5eed0000-0000-0000-0000-000000000017', 'tallulah@greenleaf.test', 'Talia Ridge', 'Tallulah Ridge Farm',
    '5 Laurel Ridge Road', 'Clayton', '30525',
    'A mountain farm in Rabun County raising heritage pigs, vegetables, and shiitake mushrooms on oak logs.',
    34.893200, -83.380000, 'farm', false);
  sweetgum_id := pg_temp.seed_listed_farm(
    '5eed0000-0000-0000-0000-000000000018', 'sweetgum@greenleaf.test', 'Sam Sweetgum', 'Sweetgum Hill Farm',
    '1210 Sweetgum Hill Road', 'Marietta', '30064',
    'Okra, blackberries, and duck eggs in the shadow of Kennesaw Mountain.',
    33.929000, -84.605000, 'geocoded', false);
  line_creek_id := pg_temp.seed_listed_farm(
    '5eed0000-0000-0000-0000-000000000019', 'linecreek@greenleaf.test', 'Lena Line', 'Line Creek Pastures',
    '6400 Line Creek Road', 'Palmetto', '30268',
    'Pasture-raised turkeys and an old pecan grove southwest of Atlanta.',
    33.560000, -84.740000, 'geocoded', true);

  insert into public.products (farm_id, name, category, token_value) values
    (peachtree_id, 'Collard Greens', 'vegetables', 3),
    (peachtree_id, 'Basil Bundle', 'herbs', 2),
    (peachtree_id, 'Zinnia Bouquet', 'flowers', 6),
    (river_bend_id, 'Pastured Eggs', 'eggs', 5),
    (river_bend_id, 'Whole Chicken', 'poultry', 15),
    (river_bend_id, 'Seasonal Vegetable Box', 'vegetables', 10),
    (red_clay_id, 'Sweet Potatoes', 'vegetables', 4),
    (red_clay_id, 'Field Peas', 'vegetables', 5),
    (red_clay_id, 'Muscadine Grapes', 'fruits', 5),
    (cartecay_id, 'Pink Lady Apples', 'fruits', 4),
    (cartecay_id, 'Fresh-Pressed Cider', 'other', 7),
    (cartecay_id, 'Sourwood Honey', 'honey', 10),
    (etowah_id, 'Whole Milk', 'dairy', 4),
    (etowah_id, 'Farmstead Cheddar', 'dairy', 9),
    (etowah_id, 'Grass-Fed Ground Beef', 'meat', 12),
    (gold_hollow_id, 'Mountain Honey', 'honey', 9),
    (gold_hollow_id, 'Lavender Bundle', 'herbs', 4),
    (gold_hollow_id, 'Sunflower Bouquet', 'flowers', 6),
    (oconee_id, 'Stone-Ground Grits', 'grains', 5),
    (oconee_id, 'Heirloom Cornmeal', 'grains', 5),
    (oconee_id, 'Free-Range Eggs', 'eggs', 5),
    (tallulah_id, 'Shiitake Mushrooms', 'other', 6),
    (tallulah_id, 'Heritage Pork Sausage', 'meat', 11),
    (tallulah_id, 'Mountain Salad Mix', 'vegetables', 4),
    (sweetgum_id, 'Okra', 'vegetables', 3),
    (sweetgum_id, 'Blackberries', 'fruits', 5),
    (sweetgum_id, 'Duck Eggs', 'eggs', 7),
    (line_creek_id, 'Pasture-Raised Turkey', 'poultry', 20),
    (line_creek_id, 'Georgia Pecans', 'other', 8);

  -- Badges, through the criteria with one required written answer.
  perform pg_temp.seed_badge(peachtree_id, 10, '5eedc000-0000-0000-0000-000000000006',
    'b4d9e000-0000-0000-0000-000000000006', '5eedf000-0000-0000-0000-000000000061',
    'Monthly community workdays and a pay-what-you-can farm stand for the neighborhood.',
    'Community workdays and a neighborhood farm stand.', 20);
  perform pg_temp.seed_badge(river_bend_id, 11, '5eedc000-0000-0000-0000-000000000003',
    'b4d9e000-0000-0000-0000-000000000004', '5eedf000-0000-0000-0000-000000000031',
    'Drip irrigation fed from a rainwater pond, which has cut our well use by about half.',
    'A rainwater pond and drip irrigation.', 45);
  perform pg_temp.seed_badge(cartecay_id, 12, '5eedc000-0000-0000-0000-000000000004',
    'b4d9e000-0000-0000-0000-000000000005', '5eedf000-0000-0000-0000-000000000041',
    'Wildflower strips between the apple rows and two owl boxes for rodent control.',
    'Wildflower strips and owl boxes in the orchard.', 15);
  perform pg_temp.seed_badge(etowah_id, 13, '5eedc000-0000-0000-0000-000000000005',
    'b4d9e000-0000-0000-0000-000000000003', '5eedf000-0000-0000-0000-000000000051',
    'We no-till drill our pasture seed and never plow the hay fields.',
    'No-till pasture seeding.', 60);
  perform pg_temp.seed_badge(gold_hollow_id, 14, '5eedc000-0000-0000-0000-000000000004',
    'b4d9e000-0000-0000-0000-000000000005', '5eedf000-0000-0000-0000-000000000041',
    'A half-acre pollinator meadow and nesting blocks for native bees.',
    'A pollinator meadow for native bees.', 5);
  perform pg_temp.seed_badge(oconee_id, 15, '5eedc000-0000-0000-0000-000000000005',
    'b4d9e000-0000-0000-0000-000000000003', '5eedf000-0000-0000-0000-000000000051',
    'Roller-crimped cover crops and no-till planting on every grain field since 2023.',
    'No-till planting into rolled cover crops.', 90);
  perform pg_temp.seed_badge(line_creek_id, 16, '5eedc000-0000-0000-0000-000000000003',
    'b4d9e000-0000-0000-0000-000000000004', '5eedf000-0000-0000-0000-000000000031',
    'Rotational grazing with portable water lines, so the creek stays fenced off from the turkeys.',
    'Portable water lines and a fenced creek.', 30);

  -- Upcoming volunteer opportunities, at Georgia times.
  insert into public.volunteer_opportunities (
    id, farm_id, title, description, capacity, start_at, end_at, token_amt,
    completion_requirements, safety_info, accessibility_features, accessibility_info
  ) values
    ('5eed0e00-0000-0000-0000-000000000010', peachtree_id, 'Morning harvest crew',
     'Harvesting greens and herbs for the farm stand, then setting it up.', 8,
     pg_temp.seed_eastern(2, 8), pg_temp.seed_eastern(2, 11), 6,
     'Stay for the full shift and sign out at the stand.',
     'Closed-toe shoes. Gloves, water, and sunscreen are provided.',
     '{wheelchair_accessible,outdoor_terrain}', 'Paved paths run between the raised beds, and there''s an accessible restroom.'),
    ('5eed0e00-0000-0000-0000-000000000011', peachtree_id, 'Seedling transplant evening',
     'Moving fall brassica seedlings from trays into the beds.', 10,
     pg_temp.seed_eastern(9, 17), pg_temp.seed_eastern(9, 19), 4,
     'Transplant at least one full tray.',
     'Bring a water bottle. Trowels are provided.',
     '{wheelchair_accessible}', null),
    ('5eed0e00-0000-0000-0000-000000000012', river_bend_id, 'Riverbank cleanup and fence check',
     'Picking up flood debris along the river field and walking the pasture fence.', 6,
     pg_temp.seed_eastern(5, 9), pg_temp.seed_eastern(5, 12), 8,
     'Work the full three hours and check in with Cass at the end.',
     'Boots recommended; the riverbank can be muddy. The electric fence is off during the workday.',
     '{outdoor_terrain,moderate_physical_activity}', null),
    ('5eed0e00-0000-0000-0000-000000000013', red_clay_id, 'Sweet potato dig',
     'Digging, sorting, and crating the last of the sweet potato harvest.', 2,
     pg_temp.seed_eastern(4, 8), pg_temp.seed_eastern(4, 12), 10,
     'Stay for the full dig and help load the crates.',
     'Expect to kneel and to lift crates of up to 30 pounds.',
     '{outdoor_terrain,moderate_physical_activity}', null),
    ('5eed0e00-0000-0000-0000-000000000014', cartecay_id, 'Gleaning apples for the food bank',
     'Picking the apples left after the harvest, for the county food bank.', 12,
     pg_temp.seed_eastern(10, 10), pg_temp.seed_eastern(10, 13), 6,
     'Pick at least two bushels and drop them at the packing shed.',
     'Ladders are not used; we pick only what can be reached from the ground.',
     '{outdoor_terrain}', 'The rows are on a gentle slope, and a farm wagon can carry anyone who''d rather ride.'),
    ('5eed0e00-0000-0000-0000-000000000015', gold_hollow_id, 'Pollinator meadow planting',
     'Planting native perennials and spreading seed in the new meadow.', 10,
     pg_temp.seed_eastern(14, 9.5), pg_temp.seed_eastern(14, 12.5), 7,
     'Plant your assigned section of the meadow.',
     'Bees are active nearby. Tell us before you come if you have a bee allergy.',
     '{outdoor_terrain,moderate_physical_activity}', null),
    ('5eed0e00-0000-0000-0000-000000000016', oconee_id, 'Corn shelling and mill day',
     'Shelling heirloom corn by hand and helping run the stone mill.', 4,
     pg_temp.seed_eastern(7, 13), pg_temp.seed_eastern(7, 16), 6,
     'Shell and bag at least one bushel.',
     'Hearing protection is provided near the mill.',
     '{wheelchair_accessible}', 'Indoors in the mill barn, with seating and a level concrete floor.'),
    ('5eed0e00-0000-0000-0000-000000000017', tallulah_id, 'Mushroom log inoculation',
     'Drilling and plugging oak logs with shiitake spawn for next year''s crop.', 3,
     pg_temp.seed_eastern(20, 10), pg_temp.seed_eastern(20, 14), 9,
     'Inoculate at least ten logs.',
     'Eye protection is provided. Drills are used under supervision.',
     '{moderate_physical_activity}', null),
    ('5eed0e00-0000-0000-0000-000000000018', sweetgum_id, 'Blackberry trellis building',
     'Setting posts and stringing wire for next season''s blackberry rows.', 5,
     pg_temp.seed_eastern(12, 9), pg_temp.seed_eastern(12, 12), 7,
     'Finish at least one row of trellis with your team.',
     'Gloves are required; the canes have thorns.',
     '{outdoor_terrain,moderate_physical_activity}', null),
    ('5eed0e00-0000-0000-0000-000000000019', line_creek_id, 'Pecan harvest',
     'Gathering fallen pecans under the old grove and running them through the cleaner.', 8,
     pg_temp.seed_eastern(6, 9), pg_temp.seed_eastern(6, 12), 6,
     'Gather and clean at least one sack of pecans.',
     'The ground is uneven under the trees. Sturdy shoes, please.',
     '{outdoor_terrain}', null);

  -- Morgan joins the harvest crew and the sweet potato dig; Vic joins the dig,
  -- which fills it, and the apple gleaning.
  perform set_config('request.jwt.claims',
    '{"sub": "5eed0000-0000-0000-0000-000000000003", "role": "authenticated"}', true);
  perform public.join_volunteer_opportunity('5eed0e00-0000-0000-0000-000000000010', 1);
  perform public.join_volunteer_opportunity('5eed0e00-0000-0000-0000-000000000013', 1);
  perform set_config('request.jwt.claims',
    '{"sub": "5eed0000-0000-0000-0000-000000000009", "role": "authenticated"}', true);
  perform public.join_volunteer_opportunity('5eed0e00-0000-0000-0000-000000000013', 1);
  perform public.join_volunteer_opportunity('5eed0e00-0000-0000-0000-000000000014', 1);
  perform set_config('request.jwt.claims', '', true);
end;
$$;
