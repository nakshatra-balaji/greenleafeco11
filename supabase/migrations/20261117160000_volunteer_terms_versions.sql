-- Accepted terms versions and final completion decisions (iteration plan 3B,
-- 3C, and 3D; admin and volunteering plan entry 5.4; project owner's
-- decisions, 2026-11-17).
--
-- 3B: each opportunity's disclosed terms are kept as numbered versions, and a
-- signup records the version the member accepted. The terms are the schedule,
-- the token amount, the completion requirements, the safety information, and
-- the accessibility choices and details; not the title, description, or
-- capacity. Posting makes version 1, and changing any term makes the next.
-- Joining names the version the member read, and is refused if the terms
-- have changed since.
--
-- 3C: the farm's decision is final both ways. Complete was already final;
-- incomplete now is too, so it can no longer be changed to complete. The
-- signup records who decided and when.
--
-- 3D: the credit is the token amount of the version the member accepted.
--
-- A changed terms version raises SQLSTATE GL002, which the app shows as
-- CONFLICT.

-- Terms versions ------------------------------------------------------------

create table public.volunteer_opportunity_terms (
  volunteer_opportunity_id uuid not null references public.volunteer_opportunities (id) on delete cascade,
  version integer not null check (version >= 1),
  start_at timestamptz not null,
  end_at timestamptz not null,
  token_amt integer not null check (token_amt >= 0),
  completion_requirements text,
  safety_info text,
  accessibility_features text[] not null,
  accessibility_info text,
  created_at timestamptz not null default now(),
  primary key (volunteer_opportunity_id, version)
);

-- Read only through the functions below; written only by the trigger that
-- records each version.
alter table public.volunteer_opportunity_terms enable row level security;
revoke all on public.volunteer_opportunity_terms from anon, authenticated;

-- The current version. Set only by the trigger below; the app's update grant
-- names its columns, so it can't write this one.
alter table public.volunteer_opportunities
  add column terms_version integer not null default 1 check (terms_version >= 1);

-- Every existing opportunity's terms become its version 1.
insert into public.volunteer_opportunity_terms (
  volunteer_opportunity_id, version, start_at, end_at, token_amt, completion_requirements,
  safety_info, accessibility_features, accessibility_info, created_at
)
select id, 1, start_at, end_at, token_amt, completion_requirements,
  safety_info, accessibility_features, accessibility_info, created_at
from public.volunteer_opportunities;

-- A version is never changed, and goes only with its opportunity.
-- Errors: 55000.
create function public.check_volunteer_opportunity_terms()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    raise exception 'A terms version can''t be changed' using errcode = '55000';
  end if;
  -- The opportunity is gone when its deletion reaches its versions.
  if exists (select 1 from public.volunteer_opportunities where id = old.volunteer_opportunity_id) then
    raise exception 'A terms version goes only with its opportunity' using errcode = '55000';
  end if;
  return old;
end;
$$;

revoke all on function public.check_volunteer_opportunity_terms() from public, anon, authenticated;

create trigger volunteer_opportunity_terms_check
  before update or delete on public.volunteer_opportunity_terms
  for each row execute function public.check_volunteer_opportunity_terms();

-- Numbers the terms: 1 when posted, and one more whenever a term changes,
-- whichever way the row is changed.
create function public.number_volunteer_opportunity_terms()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.terms_version := 1;
  elsif (new.start_at, new.end_at, new.token_amt, new.completion_requirements, new.safety_info,
      new.accessibility_features, new.accessibility_info)
    is distinct from (old.start_at, old.end_at, old.token_amt, old.completion_requirements, old.safety_info,
      old.accessibility_features, old.accessibility_info) then
    new.terms_version := old.terms_version + 1;
  else
    new.terms_version := old.terms_version;
  end if;
  return new;
end;
$$;

revoke all on function public.number_volunteer_opportunity_terms() from public, anon, authenticated;

create trigger volunteer_opportunities_terms_version
  before insert or update on public.volunteer_opportunities
  for each row execute function public.number_volunteer_opportunity_terms();

-- Records each new version, after the posting rules have passed.
create function public.record_volunteer_opportunity_terms()
returns trigger
language plpgsql
-- Writes the versions table, which signed-in users can't.
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.terms_version <> old.terms_version then
    insert into public.volunteer_opportunity_terms (
      volunteer_opportunity_id, version, start_at, end_at, token_amt, completion_requirements,
      safety_info, accessibility_features, accessibility_info
    ) values (
      new.id, new.terms_version, new.start_at, new.end_at, new.token_amt, new.completion_requirements,
      new.safety_info, new.accessibility_features, new.accessibility_info
    );
  end if;
  return null;
end;
$$;

revoke all on function public.record_volunteer_opportunity_terms() from public, anon, authenticated;

create trigger volunteer_opportunities_record_terms
  after insert or update on public.volunteer_opportunities
  for each row execute function public.record_volunteer_opportunity_terms();

-- Signups: the accepted version, and the farm's decision --------------------

alter table public.volunteer_signups
  add column terms_version integer,
  add column terms_accepted_at timestamptz,
  add column decided_at timestamptz,
  -- Null when SQL decided it. Only the farm's own account decides, and
  -- deleting that account deletes the farm and every signup with it, so this
  -- goes the same way.
  add column decided_by uuid references public.profiles (id) on delete cascade;

-- Existing signups accepted version 1, when they signed up. Existing
-- decisions are dated by the signup's last change, and credited to the farm's
-- account. The signups' own triggers, the audit log among them, are paused
-- so this fill isn't recorded as changes.
alter table public.volunteer_signups disable trigger user;
update public.volunteer_signups set terms_version = 1, terms_accepted_at = signed_up_at;
update public.volunteer_signups s
set decided_at = s.updated_at,
  decided_by = (select f.profile_id from public.volunteer_opportunities o join public.farms f on f.id = o.farm_id
    where o.id = s.volunteer_opportunity_id)
where s.status in ('complete', 'incomplete');
alter table public.volunteer_signups enable trigger user;

alter table public.volunteer_signups
  alter column terms_version set not null,
  alter column terms_accepted_at set not null,
  add constraint volunteer_signups_terms_version_fkey
    foreign key (volunteer_opportunity_id, terms_version)
    references public.volunteer_opportunity_terms (volunteer_opportunity_id, version) on delete cascade,
  add constraint volunteer_signups_decided_at check ((status in ('complete', 'incomplete')) = (decided_at is not null));

-- Fills what a signup made by SQL leaves out (the current version, accepted
-- when it signed up; a decision's time), and keeps the farm's decision final,
-- whichever way the row is changed. Errors: 55000.
create function public.check_volunteer_signup()
returns trigger
language plpgsql
-- Reads the opportunity, which members can't.
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.terms_version is null then
      select terms_version into new.terms_version from public.volunteer_opportunities
      where id = new.volunteer_opportunity_id;
    end if;
    new.terms_accepted_at := coalesce(new.terms_accepted_at, new.signed_up_at, now());
  elsif old.status in ('complete', 'incomplete')
    and (new.status, new.reason_incomplete, new.decided_at, new.terms_version, new.terms_accepted_at)
      is distinct from (old.status, old.reason_incomplete, old.decided_at, old.terms_version, old.terms_accepted_at) then
    raise exception 'The farm''s decision on this signup is final' using errcode = '55000';
  end if;

  if new.status in ('complete', 'incomplete') and new.decided_at is null then
    new.decided_at := now();
    new.decided_by := coalesce(new.decided_by, auth.uid());
  end if;
  return new;
end;
$$;

revoke all on function public.check_volunteer_signup() from public, anon, authenticated;

create trigger volunteer_signups_check
  before insert or update on public.volunteer_signups
  for each row execute function public.check_volunteer_signup();

-- Joining -------------------------------------------------------------------

-- Joining now names the terms version the member read (api.md §6.4), so the
-- old one-argument function goes.
drop function public.join_volunteer_opportunity(uuid);

-- A community member joins an opportunity of an approved, listed farm that is
-- accepting volunteers, hasn't started, and has room, accepting the terms
-- version they read, which must still be the current one. Joining again
-- returns the member's signup unchanged; after a withdrawal, it reuses that
-- signup with a new sign-up time and the version accepted now, if there's
-- room. A signup the farm has marked can't join again. Errors:
--   22023 no terms version given
--   42501 not a community member, or no such opportunity that the member can see
--   55000 not accepting volunteers (including cancelled), already started, or
--         already marked by the farm
--   GL001 full
--   GL002 the terms have changed since the version given
create function public.join_volunteer_opportunity(p_opportunity_id uuid, p_terms_version integer)
returns public.volunteer_signups
language plpgsql
security definer
set search_path = ''
as $$
declare
  opportunity public.volunteer_opportunities;
  signup public.volunteer_signups;
  had_signup boolean;
  taken integer;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'community_member') then
    raise exception 'Community member account required' using errcode = '42501';
  end if;
  if p_terms_version is null then
    raise exception 'Say which version of the terms you accept' using errcode = '22023';
  end if;

  -- Simultaneous joins wait here, so the count below can't go stale, and so
  -- does a farm's edit or cancellation.
  select o.* into opportunity
  from public.volunteer_opportunities o
  join public.farms f on f.id = o.farm_id
  where o.id = p_opportunity_id and f.approval_status and f.listed_status
  for update of o;
  if not found then
    raise exception 'Opportunity not found' using errcode = '42501';
  end if;

  select * into signup from public.volunteer_signups
  where volunteer_opportunity_id = opportunity.id and profile_id = auth.uid()
  for update;
  had_signup := found;

  if had_signup and signup.status = 'signed_up' then
    return signup;
  end if;
  if had_signup and signup.status in ('complete', 'incomplete') then
    raise exception 'The farm has already marked this signup' using errcode = '55000';
  end if;
  if opportunity.status <> 'accepting_volunteers' then
    raise exception 'This opportunity isn''t accepting volunteers' using errcode = '55000';
  end if;
  if opportunity.start_at <= now() then
    raise exception 'This opportunity has already started' using errcode = '55000';
  end if;
  if p_terms_version <> opportunity.terms_version then
    raise exception 'The terms have changed since you read them' using errcode = 'GL002';
  end if;

  select count(*) into taken from public.volunteer_signups
  where volunteer_opportunity_id = opportunity.id and status in ('signed_up', 'complete');
  if taken >= opportunity.capacity then
    raise exception 'This opportunity is full' using errcode = 'GL001';
  end if;

  if had_signup then
    update public.volunteer_signups
    set status = 'signed_up', cancelled_at = null, signed_up_at = now(),
      terms_version = opportunity.terms_version, terms_accepted_at = now()
    where id = signup.id
    returning * into signup;
  else
    insert into public.volunteer_signups (volunteer_opportunity_id, profile_id, terms_version, terms_accepted_at)
    values (opportunity.id, auth.uid(), opportunity.terms_version, now())
    returning * into signup;
  end if;

  return signup;
end;
$$;

revoke execute on function public.join_volunteer_opportunity(uuid, integer) from public, anon;
grant execute on function public.join_volunteer_opportunity(uuid, integer) to authenticated;

-- Confirming completion -----------------------------------------------------

-- The decision is now final both ways, records who decided and when, and
-- credits the token amount of the terms the member accepted. Otherwise
-- unchanged from 20261117150000_cancel_volunteer_opportunities.sql. Repeating
-- the same decision returns the signup unchanged. Errors:
--   22023 an outcome other than complete or incomplete; a missing or long reason
--   42501 not the owning farm, or no such signup
--   55000 cancelled by the farm; already decided otherwise; withdrawn; not
--         started yet
create or replace function public.verify_volunteer_completion(
  p_signup_id uuid,
  p_outcome public.volunteer_signup_status,
  p_reason text default null
)
returns public.volunteer_signups
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(p_reason), '');
  signup public.volunteer_signups;
  opportunity public.volunteer_opportunities;
  accepted_amount integer;
begin
  if p_outcome is null or p_outcome not in ('complete', 'incomplete') then
    raise exception 'Choose complete or incomplete' using errcode = '22023';
  end if;
  if p_outcome = 'incomplete' and v_reason is null then
    raise exception 'Give a reason; the volunteer will see it' using errcode = '22023';
  end if;
  if char_length(v_reason) > 500 then
    raise exception 'The reason must be 500 characters or fewer' using errcode = '22023';
  end if;

  -- Two requests for the same signup wait here, so it's decided and credited once.
  select * into signup from public.volunteer_signups where id = p_signup_id for update;
  if not found then
    raise exception 'Signup not found' using errcode = '42501';
  end if;
  select * into opportunity from public.volunteer_opportunities where id = signup.volunteer_opportunity_id;
  if not exists (select 1 from public.farms where id = opportunity.farm_id and profile_id = auth.uid()) then
    raise exception 'Signup not found' using errcode = '42501';
  end if;

  if opportunity.cancelled_at is not null then
    raise exception 'This opportunity was cancelled, so volunteers can''t be marked' using errcode = '55000';
  end if;
  if signup.status = 'complete' then
    if p_outcome = 'complete' then
      return signup;
    end if;
    raise exception 'This volunteer is already marked complete, and that''s final' using errcode = '55000';
  end if;
  if signup.status = 'incomplete' then
    if p_outcome = 'incomplete' and signup.reason_incomplete = v_reason then
      return signup;
    end if;
    raise exception 'This volunteer is already marked incomplete, and that''s final' using errcode = '55000';
  end if;
  if signup.status = 'cancelled' then
    raise exception 'This volunteer withdrew, so they can''t be marked' using errcode = '55000';
  end if;
  if opportunity.start_at > now() then
    raise exception 'The opportunity hasn''t started yet, so volunteers can''t be marked' using errcode = '55000';
  end if;

  if p_outcome = 'incomplete' then
    update public.volunteer_signups
    set status = 'incomplete', reason_incomplete = v_reason, decided_at = now(), decided_by = auth.uid()
    where id = signup.id
    returning * into signup;
    return signup;
  end if;

  update public.volunteer_signups
  set status = 'complete', reason_incomplete = null, decided_at = now(), decided_by = auth.uid()
  where id = signup.id
  returning * into signup;

  -- The amount the member accepted when they joined (iteration plan 3D).
  select t.token_amt into accepted_amount from public.volunteer_opportunity_terms t
  where t.volunteer_opportunity_id = signup.volunteer_opportunity_id and t.version = signup.terms_version;

  -- The unique signup is the backstop against a second credit.
  insert into public.token_transactions (kind, profile_id, farm_id, volunteer_signup_id, amount)
  values ('credit', signup.profile_id, opportunity.farm_id, signup.id, accepted_amount)
  on conflict (volunteer_signup_id) do nothing;

  return signup;
end;
$$;

-- A credit must now match the token amount of the terms the member accepted.
-- Otherwise unchanged from 20261116235000_token_ledger.sql.
-- Errors: 23514 a row that doesn't match its records.
create or replace function public.check_token_transaction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  expected_profile uuid;
  expected_farm uuid;
  expected_amount integer;
begin
  if new.kind = 'credit' then
    select s.profile_id, o.farm_id, t.token_amt into expected_profile, expected_farm, expected_amount
    from public.volunteer_signups s
    join public.volunteer_opportunities o on o.id = s.volunteer_opportunity_id
    join public.volunteer_opportunity_terms t
      on t.volunteer_opportunity_id = s.volunteer_opportunity_id and t.version = s.terms_version
    where s.id = new.volunteer_signup_id;
  elsif new.kind = 'exchange' then
    select p.farm_id, -(p.token_value * new.quantity) into expected_farm, expected_amount
    from public.products p where p.id = new.product_id;
    expected_profile := new.profile_id;
  else
    select t.profile_id, t.farm_id into expected_profile, expected_farm
    from public.token_transactions t where t.id = new.corrects_transaction_id;
    expected_amount := new.amount;
  end if;

  if expected_farm is null
    or new.profile_id is distinct from expected_profile
    or new.farm_id is distinct from expected_farm
    or new.amount is distinct from expected_amount then
    raise exception 'A ledger row must match the records behind it' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- Reading -------------------------------------------------------------------

-- One version of an opportunity's terms: for the owning farm, any version;
-- for a member, the version their signup accepted. Errors: 42501 anyone else,
-- or no such version.
create function public.volunteer_opportunity_terms_version(p_opportunity_id uuid, p_version integer)
returns public.volunteer_opportunity_terms
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  terms public.volunteer_opportunity_terms;
begin
  select t.* into terms from public.volunteer_opportunity_terms t
  where t.volunteer_opportunity_id = p_opportunity_id and t.version = p_version
    and (
      exists (select 1 from public.volunteer_opportunities o join public.farms f on f.id = o.farm_id
        where o.id = t.volunteer_opportunity_id and f.profile_id = auth.uid())
      or exists (select 1 from public.volunteer_signups s
        where s.volunteer_opportunity_id = t.volunteer_opportunity_id and s.terms_version = t.version
          and s.profile_id = auth.uid())
    );
  if not found then
    raise exception 'Terms not found' using errcode = '42501';
  end if;
  return terms;
end;
$$;

revoke execute on function public.volunteer_opportunity_terms_version(uuid, integer) from public, anon;
grant execute on function public.volunteer_opportunity_terms_version(uuid, integer) to authenticated;

-- Finding opportunities now gives each one's current terms version, for
-- joining. Otherwise unchanged from
-- 20261116230000_find_volunteer_opportunities.sql; the return type changes,
-- so it's dropped and created again.
drop function public.list_volunteer_opportunities(uuid, integer, timestamptz, uuid);

create function public.list_volunteer_opportunities(
  p_farm_public_id uuid default null,
  p_limit integer default 20,
  p_after_start_at timestamptz default null,
  p_after_id uuid default null
)
returns table (
  id uuid,
  title text,
  description text,
  start_at timestamptz,
  end_at timestamptz,
  token_amt integer,
  capacity integer,
  spots_left integer,
  is_full boolean,
  completion_requirements text,
  safety_info text,
  accessibility_features text[],
  accessibility_info text,
  -- The version these terms are; joining sends it back.
  terms_version integer,
  farm_public_id uuid,
  farm_name text,
  farm_city text,
  farm_state text,
  farm_time_zone text,
  -- The caller's active signup, for Withdraw; null when they haven't signed
  -- up or have withdrawn.
  my_signup_id uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'The page size must be from 1 to 100' using errcode = '22023';
  end if;
  if (p_after_start_at is null) <> (p_after_id is null) then
    raise exception 'A page cursor needs both start_at and id' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'community_member') then
    return;
  end if;

  return query
  with shown as (
    select o.*, f.public_id as farm_public_id, f.farm_name, f.address_city, f.address_state, f.time_zone,
      (select count(*)::integer from public.volunteer_signups s
        where s.volunteer_opportunity_id = o.id and s.status in ('signed_up', 'complete')) as taken
    from public.volunteer_opportunities o
    join public.farms f on f.id = o.farm_id
    where o.status = 'accepting_volunteers'
      and o.start_at > now()
      and f.approval_status
      and f.listed_status
      and (p_farm_public_id is null or f.public_id = p_farm_public_id)
      and (p_after_id is null or (o.start_at, o.id) > (p_after_start_at, p_after_id))
    order by o.start_at, o.id
    limit p_limit
  )
  select v.id, v.title, v.description, v.start_at, v.end_at, v.token_amt, v.capacity,
    greatest(v.capacity - v.taken, 0), v.taken >= v.capacity,
    v.completion_requirements, v.safety_info, v.accessibility_features, v.accessibility_info,
    v.terms_version,
    v.farm_public_id, v.farm_name, v.address_city, v.address_state, v.time_zone,
    (select s.id from public.volunteer_signups s
      where s.volunteer_opportunity_id = v.id and s.profile_id = auth.uid() and s.status = 'signed_up')
  from shown v
  order by v.start_at, v.id;
end;
$$;

revoke execute on function public.list_volunteer_opportunities(uuid, integer, timestamptz, uuid) from public, anon;
grant execute on function public.list_volunteer_opportunities(uuid, integer, timestamptz, uuid) to authenticated;

-- The farm's own list now gives each opportunity's current terms version.
-- Otherwise unchanged from 20261117150000_cancel_volunteer_opportunities.sql.
drop function public.my_volunteer_opportunities(integer, timestamptz, uuid);

create function public.my_volunteer_opportunities(
  p_limit integer default 50,
  p_before_start_at timestamptz default null,
  p_before_id uuid default null
)
returns table (
  id uuid,
  title text,
  description text,
  capacity integer,
  start_at timestamptz,
  end_at timestamptz,
  status public.volunteer_opportunity_status,
  token_amt integer,
  completion_requirements text,
  safety_info text,
  accessibility_features text[],
  accessibility_info text,
  created_at timestamptz,
  updated_at timestamptz,
  cancelled_at timestamptz,
  cancelled_reason text,
  terms_version integer,
  spots_taken integer,
  terms_locked boolean,
  deletable boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'The page size must be from 1 to 100' using errcode = '22023';
  end if;
  if (p_before_start_at is null) <> (p_before_id is null) then
    raise exception 'A page cursor needs both start_at and id' using errcode = '22023';
  end if;

  return query
  select o.id, o.title, o.description, o.capacity, o.start_at, o.end_at, o.status, o.token_amt,
    o.completion_requirements, o.safety_info, o.accessibility_features, o.accessibility_info,
    o.created_at, o.updated_at, o.cancelled_at, o.cancelled_reason, o.terms_version,
    (select count(*)::integer from public.volunteer_signups s
      where s.volunteer_opportunity_id = o.id and s.status in ('signed_up', 'complete')),
    exists (select 1 from public.volunteer_signups s
      where s.volunteer_opportunity_id = o.id and s.status <> 'cancelled'),
    not exists (select 1 from public.volunteer_signups s where s.volunteer_opportunity_id = o.id)
  from public.volunteer_opportunities o
  join public.farms f on f.id = o.farm_id
  where f.profile_id = auth.uid()
    and (p_before_id is null or (o.start_at, o.id) < (p_before_start_at, p_before_id))
  order by o.start_at desc, o.id desc
  limit p_limit;
end;
$$;

revoke execute on function public.my_volunteer_opportunities(integer, timestamptz, uuid) from public, anon;
grant execute on function public.my_volunteer_opportunities(integer, timestamptz, uuid) to authenticated;

-- My volunteering now gives the terms version each signup accepted and when,
-- and when the farm decided; token_amt is now the accepted version's amount,
-- which is what a completed signup is credited. Otherwise unchanged from
-- 20261117150000_cancel_volunteer_opportunities.sql.
drop function public.my_volunteer_signups(integer, timestamptz, uuid);

create function public.my_volunteer_signups(
  p_limit integer default 50,
  p_before_start_at timestamptz default null,
  p_before_id uuid default null
)
returns table (
  id uuid,
  status public.volunteer_signup_status,
  signed_up_at timestamptz,
  reason_incomplete text,
  opportunity_id uuid,
  title text,
  start_at timestamptz,
  end_at timestamptz,
  opportunity_status public.volunteer_opportunity_status,
  token_amt integer,
  farm_name text,
  farm_city text,
  farm_state text,
  farm_time_zone text,
  tokens_earned integer,
  opportunity_cancelled_at timestamptz,
  opportunity_cancelled_reason text,
  terms_version integer,
  terms_accepted_at timestamptz,
  decided_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'The page size must be from 1 to 100' using errcode = '22023';
  end if;
  if (p_before_start_at is null) <> (p_before_id is null) then
    raise exception 'A page cursor needs both start_at and id' using errcode = '22023';
  end if;

  return query
  select s.id, s.status, s.signed_up_at, s.reason_incomplete,
    o.id, o.title, o.start_at, o.end_at, o.status, t.token_amt,
    f.farm_name, f.address_city, f.address_state, f.time_zone,
    (select x.amount from public.token_transactions x where x.volunteer_signup_id = s.id),
    o.cancelled_at, o.cancelled_reason,
    s.terms_version, s.terms_accepted_at, s.decided_at
  from public.volunteer_signups s
  join public.volunteer_opportunities o on o.id = s.volunteer_opportunity_id
  join public.volunteer_opportunity_terms t on t.volunteer_opportunity_id = s.volunteer_opportunity_id and t.version = s.terms_version
  join public.farms f on f.id = o.farm_id
  where s.profile_id = auth.uid()
    and s.status <> 'cancelled'
    and (p_before_id is null or (o.start_at, s.id) < (p_before_start_at, p_before_id))
  order by o.start_at desc, s.id desc
  limit p_limit;
end;
$$;

revoke execute on function public.my_volunteer_signups(integer, timestamptz, uuid) from public, anon;
grant execute on function public.my_volunteer_signups(integer, timestamptz, uuid) to authenticated;

-- A farm's volunteers now come with the terms version each accepted and
-- when, and when the farm decided. Otherwise unchanged from
-- 20261116220000_volunteer_signups.sql.
drop function public.opportunity_volunteers(uuid);

create function public.opportunity_volunteers(p_opportunity_id uuid)
returns table (
  signup_id uuid,
  name text,
  status public.volunteer_signup_status,
  signed_up_at timestamptz,
  terms_version integer,
  terms_accepted_at timestamptz,
  decided_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.volunteer_opportunities o
    join public.farms f on f.id = o.farm_id
    where o.id = p_opportunity_id and f.profile_id = auth.uid()
  ) then
    raise exception 'Opportunity not found' using errcode = '42501';
  end if;

  return query
  select s.id, p.name, s.status, s.signed_up_at, s.terms_version, s.terms_accepted_at, s.decided_at
  from public.volunteer_signups s
  join public.profiles p on p.id = s.profile_id
  where s.volunteer_opportunity_id = p_opportunity_id
    and s.status <> 'cancelled'
  order by s.signed_up_at, s.id;
end;
$$;

revoke execute on function public.opportunity_volunteers(uuid) from public, anon;
grant execute on function public.opportunity_volunteers(uuid) to authenticated;

-- The audit log ---------------------------------------------------------------

-- Each version is recorded against its opportunity, so posting or changing
-- the terms reads as one event with the version it made.
create trigger volunteer_opportunity_terms_audit after insert or update or delete on public.volunteer_opportunity_terms
  for each row execute function audit.log_change('volunteer_opportunity_id');

-- Reading the log as events now counts a terms version as part of its
-- opportunity's event. Otherwise unchanged from 20261117140000_audit_events.sql.
create or replace function public.admin_audit_events(
  p_types text[] default null,
  p_search text default null,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_limit integer default 20,
  p_before_at timestamptz default null,
  p_before_id uuid default null,
  p_event_id uuid default null
)
returns table (
  event_id uuid,
  event_type text,
  occurred_at timestamptz,
  actor_id uuid,
  actor_name text,
  actor_role public.user_role,
  subject_kind text,
  subject_id uuid,
  subject_name text,
  farm_id uuid,
  farm_name text,
  member_id uuid,
  member_name text,
  changes jsonb,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  search_text text := nullif(lower(btrim(p_search)), '');
  event_transaction xid8;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') then
    raise exception 'Administrator account required' using errcode = '42501';
  end if;
  if p_types is not null and not p_types <@ array[
    'accounts', 'invitations', 'farms', 'products', 'criteria', 'evidence', 'reviews', 'badges',
    'volunteering', 'tokens'
  ] then
    raise exception 'Unknown event type' using errcode = '22023';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 101 then
    raise exception 'The limit must be between 1 and 101' using errcode = '22023';
  end if;
  if length(search_text) > 100 then
    raise exception 'Search for at most 100 characters' using errcode = '22023';
  end if;
  if p_from is not null and p_to is not null and p_from >= p_to then
    raise exception 'The date range must end after it starts' using errcode = '22023';
  end if;
  if (p_before_at is null) <> (p_before_id is null) then
    raise exception 'A cursor needs both its time and its ID' using errcode = '22023';
  end if;

  if p_event_id is not null then
    select l.transaction_id into event_transaction from audit.audit_log l where l.id = p_event_id;
    if not found then
      return;
    end if;
  end if;

  return query
  with logged as (
    select l.id, l.profile_id, l.table_name, l.action, l.old_data, l.new_data, l.transaction_id, l.changed_at,
      case l.table_name
        when 'profiles' then 'profile'
        when 'consents' then 'profile'
        when 'invitations' then 'invitation'
        when 'farms' then 'farm'
        when 'products' then 'product'
        when 'criteria' then 'criterion'
        when 'evidence_fields' then 'criterion'
        when 'badge_types' then 'badge_type'
        when 'evidence_submissions' then 'submission'
        when 'evidence_submission_fields' then 'submission'
        when 'review_decisions' then 'submission'
        when 'badges' then 'badge'
        when 'badge_submissions' then 'badge'
        when 'volunteer_opportunities' then 'opportunity'
        when 'volunteer_opportunity_terms' then 'opportunity'
        when 'volunteer_signups' then 'signup'
        when 'token_transactions' then 'token'
      end as kind,
      -- Answers are logged against their submission and a badge's links
      -- against their badge already.
      case l.table_name
        when 'consents' then (coalesce(l.new_data, l.old_data) ->> 'profile_id')::uuid
        when 'evidence_fields' then (coalesce(l.new_data, l.old_data) ->> 'criteria_id')::uuid
        when 'review_decisions' then (coalesce(l.new_data, l.old_data) ->> 'evidence_submission_id')::uuid
        else l.record_id
      end as subject
    from audit.audit_log l
    where (event_transaction is null or l.transaction_id = event_transaction)
      and (p_from is null or l.changed_at >= p_from)
      and (p_to is null or l.changed_at < p_to)
  ),
  grouped as (
    select
      (array_agg(g.id order by g.changed_at, g.id))[1] as e_id,
      min(g.changed_at) as e_at,
      g.profile_id as e_actor,
      g.kind as e_kind,
      g.subject as e_subject,
      bool_or(g.table_name = 'review_decisions') as e_reviewed,
      jsonb_agg(jsonb_build_object(
        'table', g.table_name,
        'action', g.action,
        'label', case g.table_name
          when 'evidence_fields' then coalesce(g.new_data, g.old_data) ->> 'label'
          when 'evidence_submission_fields' then audit.row_data('evidence_fields',
            (coalesce(g.new_data, g.old_data) ->> 'evidence_field_id')::uuid) ->> 'label'
          when 'badge_submissions' then audit.row_data('criteria', (audit.row_data('evidence_submissions',
            (coalesce(g.new_data, g.old_data) ->> 'evidence_submission_id')::uuid) ->> 'criteria_id')::uuid) ->> 'name'
        end,
        'fields', audit.changed_fields(g.table_name, g.old_data, g.new_data)
      ) order by g.changed_at, g.id) as e_changes
    from logged g
    group by g.transaction_id, g.profile_id, g.kind, g.subject
  ),
  described as (
    select e.*,
      case e.e_kind
        when 'profile' then 'accounts'
        when 'invitation' then 'invitations'
        when 'farm' then 'farms'
        when 'product' then 'products'
        when 'criterion' then 'criteria'
        when 'badge_type' then 'criteria'
        when 'submission' then case when e.e_reviewed then 'reviews' else 'evidence' end
        when 'badge' then 'badges'
        when 'opportunity' then 'volunteering'
        when 'signup' then 'volunteering'
        else 'tokens'
      end as e_type,
      audit.row_data(case e.e_kind
        when 'profile' then 'profiles'
        when 'invitation' then 'invitations'
        when 'farm' then 'farms'
        when 'product' then 'products'
        when 'criterion' then 'criteria'
        when 'badge_type' then 'badge_types'
        when 'submission' then 'evidence_submissions'
        when 'badge' then 'badges'
        when 'opportunity' then 'volunteer_opportunities'
        when 'signup' then 'volunteer_signups'
        else 'token_transactions'
      end, e.e_subject) as e_row
    from grouped e
  ),
  labeled as (
    select d.e_id, d.e_at, d.e_actor, d.e_kind, d.e_subject, d.e_type, d.e_changes,
      actor_profile.name as a_name,
      actor_profile.role as a_role,
      case d.e_kind
        when 'profile' then subject_profile.name
        when 'invitation' then d.e_row ->> 'name'
        when 'farm' then d.e_row ->> 'farm_name'
        when 'product' then d.e_row ->> 'name'
        when 'criterion' then d.e_row ->> 'name'
        when 'badge_type' then d.e_row ->> 'name'
        when 'submission' then audit.row_data('criteria', (d.e_row ->> 'criteria_id')::uuid) ->> 'name'
        when 'badge' then audit.row_data('badge_types', (d.e_row ->> 'badge_type_id')::uuid) ->> 'name'
        when 'opportunity' then d.e_row ->> 'title'
        else coalesce(o.opportunity ->> 'title',
          audit.row_data('products', (d.e_row ->> 'product_id')::uuid) ->> 'name')
      end as s_name,
      fr.farm_ref as f_id,
      audit.row_data('farms', fr.farm_ref) ->> 'farm_name' as f_name,
      mr.member_ref as m_id,
      member_profile.name as m_name
    from described d
    left join public.profiles actor_profile on actor_profile.id = d.e_actor
    left join public.profiles subject_profile on d.e_kind = 'profile' and subject_profile.id = d.e_subject
    cross join lateral (
      select case d.e_kind
        when 'signup' then audit.row_data('volunteer_opportunities', (d.e_row ->> 'volunteer_opportunity_id')::uuid)
        when 'token' then audit.row_data('volunteer_opportunities', (audit.row_data('volunteer_signups',
          (d.e_row ->> 'volunteer_signup_id')::uuid) ->> 'volunteer_opportunity_id')::uuid)
      end as opportunity
    ) o
    cross join lateral (
      select case d.e_kind
        when 'farm' then d.e_subject
        when 'profile' then (select f.id from public.farms f where f.profile_id = d.e_subject)
        when 'signup' then (o.opportunity ->> 'farm_id')::uuid
        else (d.e_row ->> 'farm_id')::uuid
      end as farm_ref
    ) fr
    cross join lateral (
      select case when d.e_kind in ('signup', 'token') then (d.e_row ->> 'profile_id')::uuid end as member_ref
    ) mr
    left join public.profiles member_profile on member_profile.id = mr.member_ref
  ),
  matching as (
    select m.* from labeled m
    where (p_event_id is null or m.e_id = p_event_id)
      and (p_types is null or cardinality(p_types) = 0 or m.e_type = any (p_types))
      and (search_text is null
        or position(search_text in lower(concat_ws(' ', m.a_name, m.s_name, m.f_name, m.m_name))) > 0)
  )
  select m.e_id, m.e_type, m.e_at, m.e_actor, m.a_name, m.a_role, m.e_kind, m.e_subject, m.s_name,
    m.f_id, m.f_name, m.m_id, m.m_name, m.e_changes,
    (select count(*) from matching)
  from matching m
  where p_before_at is null or (m.e_at, m.e_id) < (p_before_at, p_before_id)
  order by m.e_at desc, m.e_id desc
  limit p_limit;
end;
$$;
