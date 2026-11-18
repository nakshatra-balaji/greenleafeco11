-- The audit log (audit log plan step 1; decisions 2026-11-17). Every insert,
-- update, and delete on the tables that hold user or farm data is recorded,
-- with the user who made it, in a schema the API can't reach. Nothing reads
-- it yet: an administrator-only function will turn its rows into events
-- (plan step 2). Rows are never changed or removed, including the rows of a
-- farm or member that's since been deleted.

create schema audit;

-- The API exposes only `public` and `graphql_public` (config.toml), and no
-- application role may use this schema, so the log can't be read or written
-- through the API even by the secret key.
revoke all on schema audit from public, anon, authenticated, service_role;

create type audit.audit_action as enum ('create', 'update', 'delete');

-- One row per changed row. The data columns hold the whole row before and
-- after the change, so they include private evidence answers, file paths,
-- and contact details: only the event function may read them, and it returns
-- summaries (security.md).
create table audit.audit_log (
  id uuid primary key default gen_random_uuid(),
  -- The user who made the change; null for SQL, the seed's own steps, and
  -- scheduled jobs. Not a foreign key, so a deleted account's rows stay.
  profile_id uuid,
  table_name text not null,
  -- The changed row's ID. An evidence answer is recorded against its
  -- submission and a badge's submission link against its badge, since those
  -- tables have two-column keys.
  record_id uuid not null,
  action audit.audit_action not null,
  old_data jsonb,
  new_data jsonb,
  -- Groups the rows one action wrote, such as a review decision with the
  -- submission it decides and the badge it issues.
  transaction_id xid8 not null default pg_current_xact_id(),
  -- The time of the change itself, not its transaction's start, so the rows
  -- one transaction writes keep their order.
  changed_at timestamptz not null default clock_timestamp(),
  constraint audit_log_data_matches_action check (
    (action = 'create' and old_data is null and new_data is not null)
    or (action = 'update' and old_data is not null and new_data is not null)
    or (action = 'delete' and old_data is not null and new_data is null)
  )
);

create index audit_log_changed_at on audit.audit_log (changed_at, id);
create index audit_log_record on audit.audit_log (table_name, record_id, changed_at);
create index audit_log_profile on audit.audit_log (profile_id, changed_at);
create index audit_log_transaction on audit.audit_log (transaction_id);

revoke all on table audit.audit_log from public, anon, authenticated, service_role;

-- Append-only: no change or removal, by anyone, including the table's owner.
create function audit.refuse_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'The audit log is append-only' using errcode = '55000';
end;
$$;

create trigger audit_log_append_only
  before update or delete on audit.audit_log
  for each row execute function audit.refuse_change();

create trigger audit_log_no_truncate
  before truncate on audit.audit_log
  for each statement execute function audit.refuse_change();

-- The user a change is recorded against. A signed-in user always comes
-- first, so nothing sent through the API can name someone else. Without one,
-- the sign-up trigger and the invite function name the user themselves
-- (audit.act_as); otherwise there's no user.
create function audit.current_actor()
returns uuid
language sql
stable
set search_path = ''
as $$
  select coalesce(auth.uid(), nullif(current_setting('green_leaf.actor_id', true), '')::uuid);
$$;

-- Names the user recorded for changes that follow in this transaction, where
-- no user is signed in. Returns the user named before, so the caller can put
-- it back before it finishes: the seed, for one, makes many accounts in one
-- transaction.
create function audit.act_as(p_profile_id uuid)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  previous uuid := nullif(current_setting('green_leaf.actor_id', true), '')::uuid;
begin
  perform set_config('green_leaf.actor_id', coalesce(p_profile_id::text, ''), true);
  return previous;
end;
$$;

-- Records one changed row. The trigger's argument names the key column the
-- row is recorded against, `id` when there's none. An update that changes
-- nothing but `updated_at` isn't recorded.
create function audit.log_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_row jsonb;
  new_row jsonb;
  key_column text := coalesce(tg_argv[0], 'id');
begin
  if tg_op <> 'INSERT' then
    old_row := to_jsonb(old);
  end if;
  if tg_op <> 'DELETE' then
    new_row := to_jsonb(new);
  end if;
  if tg_op = 'UPDATE' and old_row - 'updated_at' = new_row - 'updated_at' then
    return null;
  end if;

  insert into audit.audit_log (profile_id, table_name, record_id, action, old_data, new_data)
  values (
    audit.current_actor(),
    tg_table_name,
    (coalesce(new_row, old_row) ->> key_column)::uuid,
    case tg_op when 'INSERT' then 'create' when 'UPDATE' then 'update' else 'delete' end::audit.audit_action,
    old_row,
    new_row
  );
  return null;
end;
$$;

revoke execute on all functions in schema audit from public, anon, authenticated, service_role;

-- Every table that holds user or farm data. Not logged: state_time_zones,
-- reference data set by migration, and Supabase's own auth and storage
-- tables. A test fails when a new public table is neither logged nor listed
-- there, so each new table is a deliberate choice.
create trigger profiles_audit after insert or update or delete on public.profiles
  for each row execute function audit.log_change();
create trigger consents_audit after insert or update or delete on public.consents
  for each row execute function audit.log_change();
create trigger invitations_audit after insert or update or delete on public.invitations
  for each row execute function audit.log_change();
create trigger farms_audit after insert or update or delete on public.farms
  for each row execute function audit.log_change();
create trigger products_audit after insert or update or delete on public.products
  for each row execute function audit.log_change();
create trigger criteria_audit after insert or update or delete on public.criteria
  for each row execute function audit.log_change();
create trigger evidence_fields_audit after insert or update or delete on public.evidence_fields
  for each row execute function audit.log_change();
create trigger evidence_submissions_audit after insert or update or delete on public.evidence_submissions
  for each row execute function audit.log_change();
create trigger evidence_submission_fields_audit after insert or update or delete on public.evidence_submission_fields
  for each row execute function audit.log_change('evidence_submission_id');
create trigger review_decisions_audit after insert or update or delete on public.review_decisions
  for each row execute function audit.log_change();
create trigger badge_types_audit after insert or update or delete on public.badge_types
  for each row execute function audit.log_change();
create trigger badges_audit after insert or update or delete on public.badges
  for each row execute function audit.log_change();
create trigger badge_submissions_audit after insert or update or delete on public.badge_submissions
  for each row execute function audit.log_change('badge_id');
create trigger volunteer_opportunities_audit after insert or update or delete on public.volunteer_opportunities
  for each row execute function audit.log_change();
create trigger volunteer_signups_audit after insert or update or delete on public.volunteer_signups
  for each row execute function audit.log_change();
create trigger token_transactions_audit after insert or update or delete on public.token_transactions
  for each row execute function audit.log_change();

-- Replaces the sign-up trigger function from invitation_functions, unchanged
-- except that it names the user the log records: Supabase creates the
-- account without anyone signed in. A sign-up is recorded against the new
-- account, an invitee's account against the administrator who invited them.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_name text := trim(new.raw_user_meta_data ->> 'name');
  user_role text := new.raw_user_meta_data ->> 'role';
  consent_version text := trim(new.raw_user_meta_data ->> 'consent_version');
  invited public.invitations;
  previous_actor uuid;
begin
  -- An invited reviewer or administrator. The invite-user Edge Function passes
  -- the invitation's id in the metadata. App users can't read invitations, so
  -- a public sign-up can't supply a matching id and take the invitation's role.
  -- (Supabase sets auth.users.invited_at only after this insert, so it can't be
  -- used instead.) The role and name come from the invitation, never the
  -- metadata, and invitees record no consent.
  if new.raw_user_meta_data ? 'invitation_id' then
    select * into invited from public.invitations
    where id::text = new.raw_user_meta_data ->> 'invitation_id'
      and email = lower(new.email)
      and accepted_at is null
      and expires_at > now();

    if invited.id is null then
      raise exception 'No pending invitation for this email';
    end if;

    previous_actor := audit.act_as(invited.invited_by);
    insert into public.profiles (id, name, role)
    values (new.id, invited.name, invited.role);
    perform audit.act_as(previous_actor);

    return new;
  end if;

  if user_name is null or user_name = '' then
    raise exception 'Sign-up requires a name';
  end if;

  -- The first administrator, from first-run setup. The lock makes
  -- simultaneous sign-ups wait for each other, so only one can become admin.
  -- Administrators run the pilot rather than take part, so they record no consent.
  if user_role = 'admin' then
    perform pg_advisory_xact_lock(hashtext('green_leaf_administrators'));

    if exists (select 1 from public.profiles where role = 'admin') then
      raise exception 'An administrator already exists';
    end if;

    previous_actor := audit.act_as(new.id);
    insert into public.profiles (id, name, role)
    values (new.id, user_name, 'admin');
    perform audit.act_as(previous_actor);

    return new;
  end if;

  -- Public sign-up can create only these two roles; reviewers and other
  -- admins come from invitations.
  if user_role is null or user_role not in ('farm', 'community_member') then
    raise exception 'Sign-up role must be farm or community_member';
  end if;

  if consent_version is null or consent_version = '' then
    raise exception 'Sign-up requires a consent version';
  end if;

  previous_actor := audit.act_as(new.id);
  insert into public.profiles (id, name, role)
  values (new.id, user_name, user_role::public.user_role);

  insert into public.consents (profile_id, type, version, granted_at)
  values (new.id, 'data_collection_consent', consent_version, now());
  perform audit.act_as(previous_actor);

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Replaces prepare_invitation from invitation_functions, unchanged except
-- that it names the user the log records: the invite-user Edge Function
-- calls it with the secret key, so the sending administrator isn't signed
-- in. The invitation, and on a re-send the invitee's profile, are recorded
-- against them. When the function can't send the email it undoes this
-- itself, and that's recorded with no user.
create or replace function public.prepare_invitation(
  p_email text,
  p_role public.user_role,
  p_name text,
  p_invited_by uuid
)
returns public.invitations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(p_email));
  v_name text := btrim(p_name);
  v_invitation public.invitations;
  v_user_id uuid;
  v_previous_actor uuid;
begin
  if not exists (select 1 from public.profiles where id = p_invited_by and role = 'admin') then
    raise exception 'Only administrators can send invitations' using errcode = '42501';
  end if;

  if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+$' then
    raise exception 'A valid email address is required' using errcode = '22023';
  end if;
  if p_role is null or p_role not in ('reviewer', 'admin') then
    raise exception 'Invitations are only for reviewers and administrators' using errcode = '22023';
  end if;
  if v_name is null or v_name = '' then
    raise exception 'An invitation requires a name' using errcode = '22023';
  end if;

  -- One invitation request per email at a time.
  perform pg_advisory_xact_lock(hashtext('green_leaf_invitation:' || v_email));

  select * into v_invitation from public.invitations where email = v_email for update;
  select id into v_user_id from auth.users where lower(email) = v_email;

  if v_invitation.id is not null
    and v_invitation.accepted_at is null
    and v_invitation.expires_at > now() then
    raise exception 'This email already has a pending invitation' using errcode = '23505';
  end if;

  -- A login is only allowed here if it's an expired invitation's never-used
  -- login, which Supabase reuses for the new link.
  if v_user_id is not null
    and (v_invitation.id is null or v_invitation.accepted_at is not null) then
    raise exception 'This email already has an account' using errcode = '23505';
  end if;

  v_previous_actor := audit.act_as(p_invited_by);

  if v_invitation.id is null then
    insert into public.invitations (email, role, name, invited_by, expires_at)
    values (v_email, p_role, v_name, p_invited_by, now() + interval '24 hours')
    returning * into v_invitation;
  else
    -- Re-sending an expired invitation, or one whose account was deleted.
    update public.invitations
    set role = p_role,
        name = v_name,
        invited_by = p_invited_by,
        expires_at = now() + interval '24 hours',
        accepted_at = null
    where id = v_invitation.id
    returning * into v_invitation;
  end if;

  -- On a re-send, Supabase reuses the existing login and the sign-up trigger
  -- doesn't run again, so update the profile it created the first time.
  if v_user_id is not null then
    update public.profiles set role = p_role, name = v_name where id = v_user_id;
  end if;

  perform audit.act_as(v_previous_actor);
  return v_invitation;
end;
$$;

revoke execute on function public.prepare_invitation(text, public.user_role, text, uuid)
  from public, anon, authenticated;
grant execute on function public.prepare_invitation(text, public.user_role, text, uuid)
  to service_role;
