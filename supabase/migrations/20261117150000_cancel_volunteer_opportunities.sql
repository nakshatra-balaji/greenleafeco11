-- Cancelling an opportunity that has signups (iteration plan 3A; admin and
-- volunteering plan entry 4.3; project owner's decisions, 2026-11-17). The
-- owning farm cancels before the start, with an optional reason. It's final:
-- a cancelled opportunity can't be edited, reopened, joined, withdrawn from,
-- or marked, so no tokens are credited for it. Its signups are kept, and the
-- volunteers see it as cancelled by the farm, with the reason.
--
-- Cancelling also stops it accepting volunteers, so finding opportunities
-- (list_volunteer_opportunities) and the Farms tab's "volunteers needed"
-- marker (list_public_farms), which show only those accepting volunteers,
-- leave it out unchanged. Deleting is unchanged too: only while nobody has
-- ever signed up.

alter table public.volunteer_opportunities
  add column cancelled_at timestamptz,
  add column cancelled_reason text,
  add constraint volunteer_opportunities_cancelled_reason check (
    cancelled_reason is null
    or (cancelled_at is not null and btrim(cancelled_reason) <> '' and char_length(cancelled_reason) <= 500)
  ),
  add constraint volunteer_opportunities_cancelled_closed check (
    cancelled_at is null or status = 'not_accepting_volunteers'
  );

-- Farms read the new columns through their existing select grant. The insert
-- and update grants name their columns, so neither new one can be written
-- from the app; only cancel_volunteer_opportunity below sets them.

-- The posting rules, now with cancelling: a cancelled opportunity can't be
-- changed at all, and one can be cancelled only before it starts. Otherwise
-- unchanged from 20261116200100_volunteer_opportunities.sql. Errors:
--   22023 a start that isn't in the future, when posting or rescheduling
--   55000 a locked term changed, or capacity below the spots taken, while
--         anyone is signed up; any change to a cancelled opportunity;
--         cancelling one that has started
create or replace function public.check_volunteer_opportunity()
returns trigger
language plpgsql
-- Reads signups, which signed-in users can't.
security definer
set search_path = ''
as $$
declare
  taken integer;
begin
  if tg_op = 'UPDATE' and old.cancelled_at is not null then
    raise exception 'This opportunity was cancelled, so it can''t be changed' using errcode = '55000';
  end if;
  if tg_op = 'UPDATE' and new.cancelled_at is not null and old.start_at <= now() then
    raise exception 'This opportunity has already started, so it can''t be cancelled' using errcode = '55000';
  end if;

  if (tg_op = 'INSERT' or new.start_at is distinct from old.start_at or new.end_at is distinct from old.end_at)
    and new.start_at <= now() then
    raise exception 'The start must be in the future' using errcode = '22023';
  end if;

  if tg_op = 'UPDATE' then
    -- Joining locks this row too (entry 5.1), so a signup can't arrive
    -- between this check and the change.
    if exists (
      select 1 from public.volunteer_signups
      where volunteer_opportunity_id = new.id and status <> 'cancelled'
    ) then
      if new.token_amt is distinct from old.token_amt
        or new.start_at is distinct from old.start_at
        or new.end_at is distinct from old.end_at
        or new.completion_requirements is distinct from old.completion_requirements then
        raise exception 'People have signed up, so the tokens, date and times, and completion requirements are locked'
          using errcode = '55000';
      end if;

      select count(*) into taken from public.volunteer_signups
      where volunteer_opportunity_id = new.id and status in ('signed_up', 'complete');
      if new.capacity < taken then
        raise exception 'Capacity can''t go below the % people signed up', taken using errcode = '55000';
      end if;
    end if;
  end if;

  return new;
end;
$$;

-- The owning, approved farm cancels one of its opportunities before it
-- starts, with an optional reason of up to 500 characters that its volunteers
-- see. It stops accepting volunteers at the same time. Cancelling again
-- returns it unchanged, whatever the reason. Errors:
--   22023 a reason over 500 characters
--   42501 not the owning, approved farm, or no such opportunity
--   55000 already started
create function public.cancel_volunteer_opportunity(p_opportunity_id uuid, p_reason text default null)
returns public.volunteer_opportunities
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(p_reason), '');
  opportunity public.volunteer_opportunities;
begin
  if char_length(v_reason) > 500 then
    raise exception 'The reason must be 500 characters or fewer' using errcode = '22023';
  end if;

  -- Waits for any join in progress, which locks the same row (entry 5.1).
  select o.* into opportunity
  from public.volunteer_opportunities o
  join public.farms f on f.id = o.farm_id
  where o.id = p_opportunity_id and f.profile_id = auth.uid() and f.approval_status
  for update of o;
  if not found then
    raise exception 'Opportunity not found' using errcode = '42501';
  end if;

  if opportunity.cancelled_at is not null then
    return opportunity;
  end if;
  if opportunity.start_at <= now() then
    raise exception 'This opportunity has already started, so it can''t be cancelled' using errcode = '55000';
  end if;

  update public.volunteer_opportunities
  set cancelled_at = now(), cancelled_reason = v_reason, status = 'not_accepting_volunteers'
  where id = opportunity.id
  returning * into opportunity;

  return opportunity;
end;
$$;

revoke execute on function public.cancel_volunteer_opportunity(uuid, text) from public, anon;
grant execute on function public.cancel_volunteer_opportunity(uuid, text) to authenticated;

-- Withdrawing, now refused once the farm has cancelled, so the volunteer
-- keeps seeing it as cancelled by the farm. Otherwise unchanged from
-- 20261116220000_volunteer_signups.sql. Errors:
--   42501 no such signup of the caller's
--   55000 already started, already marked by the farm, or cancelled by the farm
create or replace function public.withdraw_volunteer_signup(p_signup_id uuid)
returns public.volunteer_signups
language plpgsql
security definer
set search_path = ''
as $$
declare
  signup public.volunteer_signups;
  opportunity public.volunteer_opportunities;
begin
  select * into signup from public.volunteer_signups
  where id = p_signup_id and profile_id = auth.uid()
  for update;
  if not found then
    raise exception 'Signup not found' using errcode = '42501';
  end if;
  select * into opportunity from public.volunteer_opportunities where id = signup.volunteer_opportunity_id;

  if signup.status = 'cancelled' then
    return signup;
  end if;
  if signup.status <> 'signed_up' then
    raise exception 'The farm has already marked this signup' using errcode = '55000';
  end if;
  if opportunity.cancelled_at is not null then
    raise exception 'The farm cancelled this opportunity' using errcode = '55000';
  end if;
  if opportunity.start_at <= now() then
    raise exception 'This opportunity has already started' using errcode = '55000';
  end if;

  update public.volunteer_signups
  set status = 'cancelled', cancelled_at = now()
  where id = signup.id
  returning * into signup;

  return signup;
end;
$$;

-- Confirming completion, now refused for a cancelled opportunity, so nothing
-- is credited for it. Otherwise unchanged from 20261116235000_token_ledger.sql.
-- Errors:
--   22023 an outcome other than complete or incomplete; a missing or long reason
--   42501 not the owning farm, or no such signup
--   55000 cancelled by the farm; not started yet; withdrawn; already
--         complete; already incomplete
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

  -- Two requests for the same signup wait here, so it's credited once.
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
  if signup.status = 'incomplete' and p_outcome = 'incomplete' then
    if signup.reason_incomplete = v_reason then
      return signup;
    end if;
    raise exception 'This volunteer is already marked incomplete; it can only be changed to complete' using errcode = '55000';
  end if;
  if signup.status = 'cancelled' then
    raise exception 'This volunteer withdrew, so they can''t be marked' using errcode = '55000';
  end if;
  if opportunity.start_at > now() then
    raise exception 'The opportunity hasn''t started yet, so volunteers can''t be marked' using errcode = '55000';
  end if;

  if p_outcome = 'incomplete' then
    update public.volunteer_signups
    set status = 'incomplete', reason_incomplete = v_reason
    where id = signup.id
    returning * into signup;
    return signup;
  end if;

  update public.volunteer_signups
  set status = 'complete', reason_incomplete = null
  where id = signup.id
  returning * into signup;

  -- The unique signup is the backstop against a second credit.
  insert into public.token_transactions (kind, profile_id, farm_id, volunteer_signup_id, amount)
  values ('credit', signup.profile_id, opportunity.farm_id, signup.id, opportunity.token_amt)
  on conflict (volunteer_signup_id) do nothing;

  return signup;
end;
$$;

-- The farm's own list now says when each was cancelled, and why. Otherwise
-- unchanged from 20261116200100_volunteer_opportunities.sql; the return type
-- changes, so it's dropped and created again.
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
    o.created_at, o.updated_at, o.cancelled_at, o.cancelled_reason,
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

-- My volunteering now says when the farm cancelled a signup's opportunity,
-- and why. Otherwise unchanged from 20261116235000_token_ledger.sql; the
-- return type changes, so it's dropped and created again.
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
  opportunity_cancelled_reason text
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
    o.id, o.title, o.start_at, o.end_at, o.status, o.token_amt,
    f.farm_name, f.address_city, f.address_state, f.time_zone,
    (select t.amount from public.token_transactions t where t.volunteer_signup_id = s.id),
    o.cancelled_at, o.cancelled_reason
  from public.volunteer_signups s
  join public.volunteer_opportunities o on o.id = s.volunteer_opportunity_id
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
