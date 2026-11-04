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
  perform set_config('request.jwt.claims',
    '{"sub": "5eed0000-0000-0000-0000-000000000004", "role": "authenticated"}', true);
  perform public.complete_farm_setup('A family farm growing vegetables and herbs with cover crops.');
  perform set_config('request.jwt.claims', '', true);
  insert into public.products (farm_id, name, category, token_value) values
    (farm_id, 'Heirloom Tomatoes', 'vegetables', 5),
    (farm_id, 'Herb Bundle', 'herbs', 3),
    (farm_id, 'Maple Syrup', 'other', 12);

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
