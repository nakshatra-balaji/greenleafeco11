-- Volunteer opportunities (admin and volunteering plan entry 4.1; decisions
-- 2026-11-15; docs/data-model.md volunteer_opportunities). An approved farm
-- posts, edits, stops and restarts, and deletes its own opportunities.
-- Finding and joining them come with entries 5.1 and 5.2.

-- Two stored states, which the farm switches between. Ended isn't stored:
-- it's worked out from end_at (decided 2026-11-15).
create type public.volunteer_opportunity_status as enum ('accepting_volunteers', 'not_accepting_volunteers');

create type public.volunteer_signup_status as enum ('signed_up', 'cancelled', 'complete', 'incomplete');

create table public.volunteer_opportunities (
  id uuid primary key default gen_random_uuid(),
  -- Deleting a farm deletes its opportunities and their signups (decided
  -- 2026-11-16), as it does its badges.
  farm_id uuid not null references public.farms (id) on delete cascade,
  title text not null check (btrim(title) <> '' and char_length(title) <= 100),
  description text check (char_length(description) <= 1000),
  -- Required, and the data model's "no capacity means never full" rule goes.
  capacity integer not null check (capacity between 1 and 500),
  -- One date with a start and an end time, entered in the farm's zone.
  start_at timestamptz not null,
  end_at timestamptz not null,
  status public.volunteer_opportunity_status not null default 'accepting_volunteers',
  -- Tokens of the posting farm credited per completed signup.
  token_amt integer not null check (token_amt >= 0),
  completion_requirements text check (char_length(completion_requirements) <= 1000),
  safety_info text check (char_length(safety_info) <= 1000),
  -- The Create opportunity form's three choices, beside the free text below.
  accessibility_features text[] not null default '{}'
    check (accessibility_features <@ array['wheelchair_accessible', 'moderate_physical_activity', 'outdoor_terrain']),
  accessibility_info text check (char_length(accessibility_info) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint volunteer_opportunities_end_after_start check (end_at > start_at)
);

create index volunteer_opportunities_farm_id_idx on public.volunteer_opportunities (farm_id);

create trigger volunteer_opportunities_set_updated_at
  before update on public.volunteer_opportunities
  for each row execute function public.set_updated_at();

-- Signups. The table is created here because the rules below depend on it;
-- joining, withdrawing, and who reads signups come with entry 5.1, so for now
-- nobody but the database reaches it. Signups are never deleted on their own:
-- a withdrawal is kept as cancelled. They go only with their farm.
create table public.volunteer_signups (
  id uuid primary key default gen_random_uuid(),
  volunteer_opportunity_id uuid not null references public.volunteer_opportunities (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete restrict,
  status public.volunteer_signup_status not null default 'signed_up',
  signed_up_at timestamptz not null default now(),
  cancelled_at timestamptz,
  reason_incomplete text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint volunteer_signups_one_per_member unique (volunteer_opportunity_id, profile_id),
  constraint volunteer_signups_cancelled_at check ((status = 'cancelled') = (cancelled_at is not null))
);

create index volunteer_signups_profile_id_idx on public.volunteer_signups (profile_id);

create trigger volunteer_signups_set_updated_at
  before update on public.volunteer_signups
  for each row execute function public.set_updated_at();

alter table public.volunteer_signups enable row level security;
revoke all on public.volunteer_signups from anon, authenticated;

-- The posting rules, whichever way the row is changed (decided 2026-11-15).
-- Errors:
--   22023 a start that isn't in the future, when posting or rescheduling
--   55000 a locked term changed, or capacity below the spots taken, while
--         anyone is signed up
create function public.check_volunteer_opportunity()
returns trigger
language plpgsql
-- Reads signups, which signed-in users can't.
security definer
set search_path = ''
as $$
declare
  taken integer;
begin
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

revoke all on function public.check_volunteer_opportunity() from public, anon, authenticated;

create trigger volunteer_opportunities_check
  before insert or update on public.volunteer_opportunities
  for each row execute function public.check_volunteer_opportunity();

-- A farm deletes only an opportunity nobody has ever signed up for, since
-- signups are kept. Deleting the farm itself takes every opportunity with it.
-- Errors: 55000.
create function public.check_volunteer_opportunity_delete()
returns trigger
language plpgsql
-- Reads signups, which signed-in users can't.
security definer
set search_path = ''
as $$
begin
  -- The farm is gone when its deletion reaches its opportunities.
  if not exists (select 1 from public.farms where id = old.farm_id) then
    return old;
  end if;
  if exists (select 1 from public.volunteer_signups where volunteer_opportunity_id = old.id) then
    raise exception 'People have signed up for this opportunity, so it can''t be deleted' using errcode = '55000';
  end if;
  return old;
end;
$$;

revoke all on function public.check_volunteer_opportunity_delete() from public, anon, authenticated;

create trigger volunteer_opportunities_check_delete
  before delete on public.volunteer_opportunities
  for each row execute function public.check_volunteer_opportunity_delete();

-- Access: the owning farm only, and only once it's approved to post or
-- change one (decided 2026-11-11). Community members find opportunities
-- through entry 5.2's function, not this table. farm_id can't change.
alter table public.volunteer_opportunities enable row level security;

create policy "Farms read their own opportunities"
  on public.volunteer_opportunities for select
  to authenticated
  using (exists (
    select 1 from public.farms f
    where f.id = farm_id and f.profile_id = (select auth.uid())
  ));

create policy "Approved farms post opportunities"
  on public.volunteer_opportunities for insert
  to authenticated
  with check (exists (
    select 1 from public.farms f
    where f.id = farm_id and f.profile_id = (select auth.uid()) and f.approval_status
  ));

create policy "Approved farms edit their own opportunities"
  on public.volunteer_opportunities for update
  to authenticated
  using (exists (
    select 1 from public.farms f
    where f.id = farm_id and f.profile_id = (select auth.uid()) and f.approval_status
  ))
  with check (exists (
    select 1 from public.farms f
    where f.id = farm_id and f.profile_id = (select auth.uid()) and f.approval_status
  ));

create policy "Approved farms delete their own opportunities"
  on public.volunteer_opportunities for delete
  to authenticated
  using (exists (
    select 1 from public.farms f
    where f.id = farm_id and f.profile_id = (select auth.uid()) and f.approval_status
  ));

revoke all on public.volunteer_opportunities from anon, authenticated;
grant select, delete on public.volunteer_opportunities to authenticated;
grant insert (
  farm_id, title, description, capacity, start_at, end_at, token_amt,
  completion_requirements, safety_info, accessibility_features, accessibility_info
) on public.volunteer_opportunities to authenticated;
grant update (
  title, description, capacity, start_at, end_at, status, token_amt,
  completion_requirements, safety_info, accessibility_features, accessibility_info
) on public.volunteer_opportunities to authenticated;

-- The signed-in farm's own opportunities, with what its screens need from the
-- signups it can't read: the spots taken, whether the locked terms apply, and
-- whether it can still be deleted. Latest start first, a page at a time: pass
-- the last row's start_at and id for the next page. Other callers get nothing.
-- Errors: 22023 a page size outside 1 to 100, or half a cursor.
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
    o.created_at, o.updated_at,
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
