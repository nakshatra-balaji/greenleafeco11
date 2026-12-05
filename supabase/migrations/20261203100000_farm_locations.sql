-- Farm locations, for the map and Farms near me (farm map plan step 1;
-- project owner, 2026-12-02).
--
-- Each farm gets a point: geocoded from its address by the geocode-farm Edge
-- Function, or placed by the farm itself. The point is private, like the
-- street address: only the farm reads it. Farm browsing returns a public
-- version of it, exact only when the farm chooses to show it and rounded to
-- about 1 km otherwise. A changed address clears the point, so a farm is
-- never shown at its old address; the Edge Function geocodes the new one.

create type public.farm_location_source as enum ('geocoded', 'farm');
-- address: matched the street address. zip: matched only the ZIP code.
-- farm: placed by the farm.
create type public.farm_location_precision as enum ('address', 'zip', 'farm');

alter table public.farms
  add column latitude numeric(8, 6),
  add column longitude numeric(9, 6),
  add column location_source public.farm_location_source,
  add column location_precision public.farm_location_precision,
  -- The farm's choice; off by default (decided 2026-12-02).
  add column show_exact_location boolean not null default false,
  -- When the point was last set.
  add column located_at timestamptz,
  -- When geocoding last tried this farm's address, matched or not, so the
  -- hourly job tries an address it can't match at most once a day.
  add column geocode_attempted_at timestamptz,
  add constraint farms_location_point check (
    (latitude is null) = (longitude is null)
    and (latitude is null) = (location_source is null)
    and (latitude is null) = (location_precision is null)
    and (latitude is null) = (located_at is null)
  ),
  add constraint farms_location_range check (
    latitude between -90 and 90 and longitude between -180 and 180
  ),
  add constraint farms_location_farm_pin check (
    (location_source = 'farm') = (location_precision = 'farm')
  );

-- The farm reads its own point (Row Level Security limits it to its own row;
-- columns are granted by name since 20261113190112_approve_farms.sql) and
-- chooses whether the exact point is shown. Every other column of the point
-- is written only by set_farm_location() and the server. When geocoding last
-- tried is the hourly job's alone.
grant select (latitude, longitude, location_source, location_precision, show_exact_location, located_at)
  on public.farms to authenticated;
grant update (show_exact_location) on public.farms to authenticated;

-- A changed address clears the point and the last attempt, so the new
-- address is geocoded and the old point is never shown.
create function public.clear_farm_location()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.address_street, new.address_city, new.address_state, new.address_zip)
    is distinct from (old.address_street, old.address_city, old.address_state, old.address_zip) then
    new.latitude := null;
    new.longitude := null;
    new.location_source := null;
    new.location_precision := null;
    new.located_at := null;
    new.geocode_attempted_at := null;
  end if;
  return new;
end;
$$;

revoke all on function public.clear_farm_location() from public, anon, authenticated;

create trigger farms_clear_location
  before update of address_street, address_city, address_state, address_zip on public.farms
  for each row execute function public.clear_farm_location();

-- The signed-in farm places or moves its own pin, such as at its gate. Only
-- points in the United States, with its states and Puerto Rico, are taken.
-- Errors:
--   42501 not a farm account
--   22023 a missing coordinate, or a point outside the United States
--   55000 the farm hasn't started setup (has no farm yet)
create function public.set_farm_location(p_latitude numeric, p_longitude numeric)
returns public.farms
language plpgsql
security definer
set search_path = ''
as $$
declare
  farm public.farms;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'farm') then
    raise exception 'Farm account required' using errcode = '42501';
  end if;
  if p_latitude is null or p_longitude is null then
    raise exception 'Give both a latitude and a longitude' using errcode = '22023';
  end if;
  if p_latitude not between 18 and 72 or p_longitude not between -180 and -65 then
    raise exception 'The pin must be in the United States' using errcode = '22023';
  end if;

  update public.farms f
  set latitude = round(p_latitude, 6),
      longitude = round(p_longitude, 6),
      location_source = 'farm',
      location_precision = 'farm',
      located_at = now()
  where f.profile_id = auth.uid()
  returning * into farm;

  if not found then
    raise exception 'Start your farm''s setup first' using errcode = '55000';
  end if;
  return farm;
end;
$$;

revoke execute on function public.set_farm_location(numeric, numeric) from public, anon;
grant execute on function public.set_farm_location(numeric, numeric) to authenticated;

-- Saves what geocoding found for a farm's address, for the geocode-farm Edge
-- Function only. The address it looked up comes back with it, and nothing is
-- saved if the farm's address has changed since, so a slow lookup can't put
-- a farm at its old address. A point never replaces the farm's own pin. With
-- no point (no match), it records only the attempt. Returns whether a point
-- was saved.
create function public.record_farm_geocode(
  p_farm_id uuid,
  p_street text,
  p_city text,
  p_state text,
  p_zip text,
  p_latitude numeric default null,
  p_longitude numeric default null,
  p_precision public.farm_location_precision default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (p_latitude is null) <> (p_longitude is null) or (p_latitude is null) <> (p_precision is null) then
    raise exception 'A point needs a latitude, a longitude, and a precision' using errcode = '22023';
  end if;
  if p_precision = 'farm' then
    raise exception 'Only the farm places its own pin' using errcode = '22023';
  end if;

  if p_latitude is null then
    update public.farms f
    set geocode_attempted_at = now()
    where f.id = p_farm_id
      and f.latitude is null
      and (f.address_street, f.address_city, f.address_state, f.address_zip)
        is not distinct from (p_street, p_city, p_state, p_zip);
    return false;
  end if;

  update public.farms f
  set latitude = round(p_latitude, 6),
      longitude = round(p_longitude, 6),
      location_source = 'geocoded',
      location_precision = p_precision,
      located_at = now(),
      geocode_attempted_at = now()
  where f.id = p_farm_id
    and f.location_source is distinct from 'farm'
    and (f.address_street, f.address_city, f.address_state, f.address_zip)
      is not distinct from (p_street, p_city, p_state, p_zip);
  return found;
end;
$$;

revoke execute on function public.record_farm_geocode(uuid, text, text, text, text, numeric, numeric, public.farm_location_precision)
  from public, anon, authenticated;
grant execute on function public.record_farm_geocode(uuid, text, text, text, text, numeric, numeric, public.farm_location_precision)
  to service_role;

-- Farms that finished setup and have no point, for the hourly job: those
-- never tried first, then those not tried for a day. Errors: 22023 for a
-- page size outside 1 to 100.
create function public.farms_needing_location(p_limit integer default 20)
returns table (id uuid, address_street text, address_city text, address_state text, address_zip text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'The page size must be from 1 to 100' using errcode = '22023';
  end if;

  return query
  select f.id, f.address_street, f.address_city, f.address_state, f.address_zip
  from public.farms f
  where f.setup_at is not null
    and f.latitude is null
    and (f.geocode_attempted_at is null or f.geocode_attempted_at < now() - interval '1 day')
  order by f.geocode_attempted_at nulls first, f.setup_at, f.id
  limit p_limit;
end;
$$;

revoke execute on function public.farms_needing_location(integer) from public, anon, authenticated;
grant execute on function public.farms_needing_location(integer) to service_role;

-- Asks the geocode-farm function to geocode farms with no point, as
-- request_evidence_cleanup does for its function: it reads the project's
-- address and service role key from Supabase Vault (project_url and
-- service_role_key) and does nothing until both are there.
create function public.request_farm_geocoding()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_key text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'service_role_key';

  if v_url is null or v_key is null then
    return null;
  end if;

  return net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/geocode-farm',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_key),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end;
$$;

revoke execute on function public.request_farm_geocoding() from public, anon, authenticated, service_role;

-- Every hour, at 41 minutes past.
select cron.schedule('farm-geocoding', '41 * * * *', 'select public.request_farm_geocoding()');

-- Farm browsing (api.md §5.1) now gives each farm's public point: exact when
-- the farm chose to show it, and otherwise rounded to two decimal places,
-- about 1 km; null when the farm has no point. Otherwise unchanged from
-- 20261116230000_find_volunteer_opportunities.sql.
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
    select f.id, f.public_id, f.farm_name, f.address_city, f.address_state,
      f.latitude, f.longitude, f.show_exact_location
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
          'location', case when f.latitude is null then null else jsonb_build_object(
            'latitude', case when f.show_exact_location then f.latitude else round(f.latitude, 2) end,
            'longitude', case when f.show_exact_location then f.longitude else round(f.longitude, 2) end,
            'exact', f.show_exact_location
          ) end,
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

-- One farm's page, with the same public point. Otherwise unchanged from
-- 20261114120000_farm_browsing.sql.
create or replace function public.get_public_farm(p_public_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'public_id', f.public_id,
    'farm_name', f.farm_name,
    'description', f.description,
    'public_location', jsonb_build_object(
      'city', f.address_city,
      'state', f.address_state
    ),
    'location', case when f.latitude is null then null else jsonb_build_object(
      'latitude', case when f.show_exact_location then f.latitude else round(f.latitude, 2) end,
      'longitude', case when f.show_exact_location then f.longitude else round(f.longitude, 2) end,
      'exact', f.show_exact_location
    ) end,
    'products', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'name', p.name,
          'category', p.category,
          'token_value', p.token_value
        )
        order by p.name, p.category, p.id
      )
      from public.products p
      where p.farm_id = f.id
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
    ), '[]'::jsonb)
  )
  from public.farms f
  where f.public_id = p_public_id
    and f.approval_status
    and f.listed_status
    and exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'community_member'
    );
$$;

-- The audit log hides a farm's exact point, as it hides its street address.
-- Otherwise unchanged from 20261117140000_audit_events.sql.
create or replace function audit.changed_fields(p_table text, p_old jsonb, p_new jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_agg(
    case when f.private
      then jsonb_build_object('name', f.key, 'private', true)
      else jsonb_build_object('name', f.key, 'private', false, 'old', p_old -> f.key, 'new', p_new -> f.key)
    end
    order by f.key
  ), '[]'::jsonb)
  from (
    select k.key,
      k.key = any (case p_table
        when 'farms' then array['contact_phone', 'contact_email', 'address_street', 'latitude', 'longitude']
        when 'invitations' then array['email']
        when 'evidence_submissions' then array['summary']
        when 'evidence_submission_fields' then array['path', 'text_value', 'date_value', 'description']
        else array[]::text[]
      end) as private
    from jsonb_object_keys(coalesce(p_old, '{}'::jsonb) || coalesce(p_new, '{}'::jsonb)) as k(key)
    where k.key not in ('id', 'public_id', 'created_at', 'updated_at', 'approved_by', 'invited_by')
      and k.key not like '%\_id'
      and coalesce(p_old -> k.key, 'null'::jsonb) is distinct from coalesce(p_new -> k.key, 'null'::jsonb)
  ) f;
$$;

revoke execute on function audit.changed_fields(text, jsonb, jsonb) from public, anon, authenticated, service_role;
