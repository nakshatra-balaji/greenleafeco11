-- set_farm_location() returns only the new point (farm map plan step 2).
-- It returned the whole farm row, which carries approved_by, which farms
-- can't read (decided 2026-11-13), and geocode_attempted_at, the hourly
-- job's alone. A new return type means dropping and making it again.
-- Otherwise unchanged from 20261203100000_farm_locations.sql.
--
-- Errors:
--   42501 not a farm account
--   22023 a missing coordinate, or a point outside the United States
--   55000 the farm hasn't started setup (has no farm yet)

drop function public.set_farm_location(numeric, numeric);

create function public.set_farm_location(p_latitude numeric, p_longitude numeric)
returns table (
  latitude numeric,
  longitude numeric,
  location_source public.farm_location_source,
  location_precision public.farm_location_precision,
  located_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved record;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'farm') then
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
  returning f.latitude, f.longitude, f.location_source, f.location_precision, f.located_at
  into saved;

  if not found then
    raise exception 'Start your farm''s setup first' using errcode = '55000';
  end if;

  return query select saved.latitude, saved.longitude, saved.location_source, saved.location_precision, saved.located_at;
end;
$$;

revoke execute on function public.set_farm_location(numeric, numeric) from public, anon;
grant execute on function public.set_farm_location(numeric, numeric) to authenticated;
