-- Members who need to find or reach a farm see its street address and
-- contact details (decided 2026-12-09; docs/api.md §6.25). Browsing still
-- shows only the city and state (§5.1).
--   * farm_visit_details() gives them to a member with an open signup at the
--     farm (signed up, and the farm hasn't cancelled the opportunity), or a
--     redemption there waiting for pickup. Anyone else gets nothing.
--   * my_volunteer_signups() also gives each farm's public ID, so a signup's
--     page can ask for them.

-- Visit details -----------------------------------------------------------------

-- A signup stays open until the member withdraws, the farm decides it, or
-- the farm cancels the opportunity; a redemption until the farm hands it
-- over. Neither approval nor listing is checked: a farm with signups or
-- redemptions has been approved, and one that unlists still has visitors.
-- The point is given only when it's the farm's own pin or matched its
-- street address; a point that matched only the ZIP code would send
-- someone to the wrong place, so directions then use the address.
create function public.farm_visit_details(p_farm_public_id uuid)
returns table (
  farm_name text,
  contact_person text,
  contact_phone text,
  contact_email text,
  address_street text,
  address_city text,
  address_state text,
  address_zip text,
  latitude numeric,
  longitude numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select f.farm_name, f.contact_person, f.contact_phone, f.contact_email,
    f.address_street, f.address_city, f.address_state, f.address_zip,
    case when f.location_precision in ('address', 'farm') then f.latitude end,
    case when f.location_precision in ('address', 'farm') then f.longitude end
  from public.farms f
  where f.public_id = p_farm_public_id
    and exists (select 1 from public.profiles where id = auth.uid() and role = 'community_member')
    and (
      exists (
        select 1
        from public.volunteer_signups s
        join public.volunteer_opportunities o on o.id = s.volunteer_opportunity_id
        where o.farm_id = f.id
          and s.profile_id = auth.uid()
          and s.status = 'signed_up'
          and o.cancelled_at is null
      )
      or exists (
        select 1
        from public.token_transactions t
        where t.farm_id = f.id
          and t.profile_id = auth.uid()
          and t.kind = 'exchange'
          and not exists (select 1 from public.redemption_handovers h where h.exchange_id = t.id)
      )
    );
$$;

revoke execute on function public.farm_visit_details(uuid) from public, anon;
grant execute on function public.farm_visit_details(uuid) to authenticated;

-- My volunteering -----------------------------------------------------------------

-- My volunteering now gives each signup's farm public ID, last. Otherwise
-- unchanged from 20261117160000_volunteer_terms_versions.sql.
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
  decided_at timestamptz,
  farm_public_id uuid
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
    s.terms_version, s.terms_accepted_at, s.decided_at,
    f.public_id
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
