-- Finding volunteer opportunities (admin and volunteering plan entry 5.2;
-- api.md §5.3; decisions 2026-11-15 and 2026-11-16).

-- Upcoming opportunities that are accepting volunteers, from approved, listed
-- farms, for signed-in community members only, as with farm browsing. Full
-- ones stay, marked full. A stopped or started opportunity leaves the list;
-- its volunteers still see it under My volunteering. Hidden farms join the
-- rule when hiding is built (admin plan, Later admin work).
--
-- Soonest start first, a page at a time: pass the last row's start_at and id
-- for the next page. p_farm_public_id narrows the list to one farm, for farm
-- detail. Other roles get nothing; signed-out callers are refused.
-- Errors: 22023 a page size outside 1 to 100, or half a cursor.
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
    v.farm_public_id, v.farm_name, v.address_city, v.address_state, v.time_zone,
    (select s.id from public.volunteer_signups s
      where s.volunteer_opportunity_id = v.id and s.profile_id = auth.uid() and s.status = 'signed_up')
  from shown v
  order by v.start_at, v.id;
end;
$$;

revoke execute on function public.list_volunteer_opportunities(uuid, integer, timestamptz, uuid) from public, anon;
grant execute on function public.list_volunteer_opportunities(uuid, integer, timestamptz, uuid) to authenticated;

-- Farm browsing (api.md §5.1) now says whether each farm needs volunteers,
-- for the Farms tab's marker. Otherwise unchanged from
-- 20261114120000_farm_browsing.sql.
create or replace function public.list_public_farms(
  p_search text default null,
  p_product_category public.product_category default null,
  p_badge_type_id uuid default null,
  p_state text default null,
  p_after_name text default null,
  p_after_public_id uuid default null,
  p_limit integer default 20
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_search text := nullif(btrim(p_search), '');
  v_state text := nullif(btrim(p_state), '');
  v_limit integer := coalesce(p_limit, 20);
  result jsonb;
begin
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'community_member'
  ) then
    return jsonb_build_object('farms', '[]'::jsonb, 'next_after', null);
  end if;

  if char_length(v_search) > 100 then
    raise exception 'Search must be 100 characters or fewer' using errcode = '22023';
  end if;
  if char_length(v_state) > 100 then
    raise exception 'State must be 100 characters or fewer' using errcode = '22023';
  end if;
  if v_limit < 1 or v_limit > 50 then
    raise exception 'Page size must be between 1 and 50' using errcode = '22023';
  end if;
  if (p_after_name is null) <> (p_after_public_id is null) then
    raise exception 'The page cursor is incomplete' using errcode = '22023';
  end if;

  with eligible as materialized (
    select f.id, f.public_id, f.farm_name, f.address_city, f.address_state
    from public.farms f
    where f.approval_status
      and f.listed_status
      and (v_search is null or position(lower(v_search) in lower(f.farm_name)) > 0)
      and (v_state is null or lower(f.address_state) = lower(v_state))
      and (
        p_product_category is null
        or exists (
          select 1 from public.products p
          where p.farm_id = f.id and p.category = p_product_category
        )
      )
      and (
        p_badge_type_id is null
        or exists (
          select 1 from public.badges b
          where b.farm_id = f.id
            and b.badge_type_id = p_badge_type_id
            and b.status = 'valid'
            and b.expires_at > now()
        )
      )
      and (
        p_after_name is null
        or (f.farm_name, f.public_id) > (p_after_name, p_after_public_id)
      )
    order by f.farm_name, f.public_id
    limit v_limit + 1
  ), shown as materialized (
    select * from eligible order by farm_name, public_id limit v_limit
  )
  select jsonb_build_object(
    'farms', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'public_id', f.public_id,
          'farm_name', f.farm_name,
          'public_location', jsonb_build_object(
            'city', f.address_city,
            'state', f.address_state
          ),
          'product_categories', coalesce((
            select jsonb_agg(categories.category order by categories.category)
            from (
              select distinct p.category::text as category
              from public.products p
              where p.farm_id = f.id
            ) categories
          ), '[]'::jsonb),
          'badges', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'public_id', b.public_id,
                'badge_type', t.name,
                'granted_at', b.granted_at,
                'expires_at', b.expires_at
              )
              order by t.position, t.name, b.public_id
            )
            from public.badges b
            join public.badge_types t on t.id = b.badge_type_id
            where b.farm_id = f.id
              and b.status = 'valid'
              and b.expires_at > now()
          ), '[]'::jsonb),
          -- At least one upcoming opportunity accepting volunteers with a spot
          -- left (decided 2026-11-16).
          'volunteers_needed', exists (
            select 1 from public.volunteer_opportunities o
            where o.farm_id = f.id
              and o.status = 'accepting_volunteers'
              and o.start_at > now()
              and (
                select count(*) from public.volunteer_signups s
                where s.volunteer_opportunity_id = o.id and s.status in ('signed_up', 'complete')
              ) < o.capacity
          )
        )
        order by f.farm_name, f.public_id
      )
      from shown f
    ), '[]'::jsonb),
    'next_after', case
      when (select count(*) from eligible) > v_limit then (
        select jsonb_build_object('farm_name', f.farm_name, 'public_id', f.public_id)
        from shown f order by f.farm_name desc, f.public_id desc limit 1
      )
      else null
    end
  ) into result;

  return result;
end;
$$;
