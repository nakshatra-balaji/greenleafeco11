-- Joining and withdrawing (admin and volunteering plan entry 5.1; api.md §6.4
-- and §6.5; decisions 2026-11-15). Entry 4.1 created volunteer_signups with no
-- app access; this adds the functions that write it and who reads it.
--
-- A full opportunity raises SQLSTATE GL001, which the app shows as
-- CAPACITY_REACHED.

-- Deleting a member deletes their signups (project owner, 2026-11-16), as
-- deleting a farm deletes its opportunities and their signups.
alter table public.volunteer_signups
  drop constraint volunteer_signups_profile_id_fkey,
  add constraint volunteer_signups_profile_id_fkey
    foreign key (profile_id) references public.profiles (id) on delete cascade;

-- A community member joins an opportunity of an approved, listed farm that is
-- accepting volunteers, hasn't started, and has room. Joining again returns
-- the member's signup unchanged; after a withdrawal, it reuses that signup
-- with a new sign-up time, if there's room. A signup the farm has marked
-- complete or incomplete can't join again. Errors:
--   42501 not a community member, or no such opportunity that the member can see
--   55000 not accepting volunteers, already started, or already marked by the farm
--   GL001 full
create function public.join_volunteer_opportunity(p_opportunity_id uuid)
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

  -- Simultaneous joins wait here, so the count below can't go stale, and so
  -- does a farm's edit, whose locks depend on the signups (entry 4.1).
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

  select count(*) into taken from public.volunteer_signups
  where volunteer_opportunity_id = opportunity.id and status in ('signed_up', 'complete');
  if taken >= opportunity.capacity then
    raise exception 'This opportunity is full' using errcode = 'GL001';
  end if;

  if had_signup then
    update public.volunteer_signups
    set status = 'signed_up', cancelled_at = null, signed_up_at = now()
    where id = signup.id
    returning * into signup;
  else
    insert into public.volunteer_signups (volunteer_opportunity_id, profile_id)
    values (opportunity.id, auth.uid())
    returning * into signup;
  end if;

  return signup;
end;
$$;

revoke execute on function public.join_volunteer_opportunity(uuid) from public, anon;
grant execute on function public.join_volunteer_opportunity(uuid) to authenticated;

-- The member withdraws their own signup before the opportunity starts, with
-- no other cutoff. The signup is kept, as cancelled; the spot reopens at once.
-- Withdrawing again returns it unchanged. Errors:
--   42501 no such signup of the caller's
--   55000 already started, or already marked by the farm
create function public.withdraw_volunteer_signup(p_signup_id uuid)
returns public.volunteer_signups
language plpgsql
security definer
set search_path = ''
as $$
declare
  signup public.volunteer_signups;
  starts timestamptz;
begin
  select * into signup from public.volunteer_signups
  where id = p_signup_id and profile_id = auth.uid()
  for update;
  if not found then
    raise exception 'Signup not found' using errcode = '42501';
  end if;
  select start_at into starts from public.volunteer_opportunities where id = signup.volunteer_opportunity_id;

  if signup.status = 'cancelled' then
    return signup;
  end if;
  if signup.status <> 'signed_up' then
    raise exception 'The farm has already marked this signup' using errcode = '55000';
  end if;
  if starts <= now() then
    raise exception 'This opportunity has already started' using errcode = '55000';
  end if;

  update public.volunteer_signups
  set status = 'cancelled', cancelled_at = now()
  where id = signup.id
  returning * into signup;

  return signup;
end;
$$;

revoke execute on function public.withdraw_volunteer_signup(uuid) from public, anon;
grant execute on function public.withdraw_volunteer_signup(uuid) to authenticated;

-- Members read their own signups. Writes go only through the functions above
-- (and, for the farm, entry 6.1's completion function).
create policy "Members read their own signups"
  on public.volunteer_signups for select
  to authenticated
  using (profile_id = (select auth.uid()));

grant select on public.volunteer_signups to authenticated;

-- The member's own signups for My volunteering, with each opportunity and its
-- farm, including opportunities that have since stopped or started, which
-- the member can't otherwise read. Withdrawn signups are left out (decided
-- 2026-11-15). Latest start first, a page at a time: pass the last row's
-- start_at and signup id for the next page. Others get nothing.
-- Errors: 22023 a page size outside 1 to 100, or half a cursor.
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
  farm_time_zone text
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
    f.farm_name, f.address_city, f.address_state, f.time_zone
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

-- A farm's volunteers for one of its own opportunities: each one's name and
-- signup status, and nothing else, since farms can't read profiles (decided
-- 2026-11-15). Volunteers who withdrew aren't listed. In sign-up order. Not
-- paged: an opportunity has at most 500 spots.
-- Errors: 42501 not the owning farm, or no such opportunity.
create function public.opportunity_volunteers(p_opportunity_id uuid)
returns table (
  signup_id uuid,
  name text,
  status public.volunteer_signup_status,
  signed_up_at timestamptz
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
  select s.id, p.name, s.status, s.signed_up_at
  from public.volunteer_signups s
  join public.profiles p on p.id = s.profile_id
  where s.volunteer_opportunity_id = p_opportunity_id
    and s.status <> 'cancelled'
  order by s.signed_up_at, s.id;
end;
$$;

revoke execute on function public.opportunity_volunteers(uuid) from public, anon;
grant execute on function public.opportunity_volunteers(uuid) to authenticated;
