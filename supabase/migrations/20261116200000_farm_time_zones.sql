-- Per-farm time zones (admin and volunteering plan entry 4.1; decided
-- 2026-11-15). Replaces the data model's single fixed time zone. Each farm
-- stores a standard zone name, such as America/Chicago, so daylight saving is
-- handled. The server sets it from the address's state, and the farm may
-- change it. A farm's volunteer opportunity times are entered and shown in
-- its zone.

-- Each state's zone. A state that spans two zones gets the one most of its
-- people use (decided 2026-11-15). A ZIP table could replace this one later
-- without changing anything else. Read only by the functions below; the app
-- keeps its own list of states.
create table public.state_time_zones (
  state_name text primary key,
  state_code text not null unique check (state_code ~ '^[A-Z]{2}$'),
  time_zone text not null
);

alter table public.state_time_zones enable row level security;
revoke all on public.state_time_zones from anon, authenticated;

insert into public.state_time_zones (state_name, state_code, time_zone) values
  ('Alabama', 'AL', 'America/Chicago'),
  ('Alaska', 'AK', 'America/Anchorage'),
  ('Arizona', 'AZ', 'America/Phoenix'),
  ('Arkansas', 'AR', 'America/Chicago'),
  ('California', 'CA', 'America/Los_Angeles'),
  ('Colorado', 'CO', 'America/Denver'),
  ('Connecticut', 'CT', 'America/New_York'),
  ('Delaware', 'DE', 'America/New_York'),
  ('District of Columbia', 'DC', 'America/New_York'),
  ('Florida', 'FL', 'America/New_York'),
  ('Georgia', 'GA', 'America/New_York'),
  ('Hawaii', 'HI', 'Pacific/Honolulu'),
  ('Idaho', 'ID', 'America/Denver'),
  ('Illinois', 'IL', 'America/Chicago'),
  ('Indiana', 'IN', 'America/New_York'),
  ('Iowa', 'IA', 'America/Chicago'),
  ('Kansas', 'KS', 'America/Chicago'),
  ('Kentucky', 'KY', 'America/New_York'),
  ('Louisiana', 'LA', 'America/Chicago'),
  ('Maine', 'ME', 'America/New_York'),
  ('Maryland', 'MD', 'America/New_York'),
  ('Massachusetts', 'MA', 'America/New_York'),
  ('Michigan', 'MI', 'America/New_York'),
  ('Minnesota', 'MN', 'America/Chicago'),
  ('Mississippi', 'MS', 'America/Chicago'),
  ('Missouri', 'MO', 'America/Chicago'),
  ('Montana', 'MT', 'America/Denver'),
  ('Nebraska', 'NE', 'America/Chicago'),
  ('Nevada', 'NV', 'America/Los_Angeles'),
  ('New Hampshire', 'NH', 'America/New_York'),
  ('New Jersey', 'NJ', 'America/New_York'),
  ('New Mexico', 'NM', 'America/Denver'),
  ('New York', 'NY', 'America/New_York'),
  ('North Carolina', 'NC', 'America/New_York'),
  ('North Dakota', 'ND', 'America/Chicago'),
  ('Ohio', 'OH', 'America/New_York'),
  ('Oklahoma', 'OK', 'America/Chicago'),
  ('Oregon', 'OR', 'America/Los_Angeles'),
  ('Pennsylvania', 'PA', 'America/New_York'),
  ('Rhode Island', 'RI', 'America/New_York'),
  ('South Carolina', 'SC', 'America/New_York'),
  ('South Dakota', 'SD', 'America/Chicago'),
  ('Tennessee', 'TN', 'America/Chicago'),
  ('Texas', 'TX', 'America/Chicago'),
  ('Utah', 'UT', 'America/Denver'),
  ('Vermont', 'VT', 'America/New_York'),
  ('Virginia', 'VA', 'America/New_York'),
  ('Washington', 'WA', 'America/Los_Angeles'),
  ('West Virginia', 'WV', 'America/New_York'),
  ('Wisconsin', 'WI', 'America/Chicago'),
  ('Wyoming', 'WY', 'America/Denver');

-- The zones a farm may use: the US zones, including Arizona's, which has no
-- daylight saving.
alter table public.farms
  add column time_zone text
    constraint farms_time_zone_us check (time_zone in (
      'America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix',
      'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu'
    ));

alter table public.state_time_zones
  add constraint state_time_zones_zone_us check (time_zone in (
    'America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix',
    'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu'
  ));

-- The zone for a state as the farm entered it: the state's name or its
-- two-letter code, ignoring case and surrounding spaces. Null for anything
-- else.
create function public.time_zone_for_state(p_state text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select z.time_zone
  from public.state_time_zones z
  where lower(z.state_name) = lower(btrim(p_state))
     or z.state_code = upper(btrim(p_state))
  limit 1;
$$;

revoke execute on function public.time_zone_for_state(text) from public, anon, authenticated;

-- Sets the farm's zone from its state when the state is set or changed. If
-- the same change also picks a zone, the farm's choice wins. A state with no
-- known zone leaves the zone as it was.
create function public.set_farm_time_zone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.time_zone is null then
      new.time_zone := public.time_zone_for_state(new.address_state);
    end if;
  elsif new.address_state is distinct from old.address_state
    and new.time_zone is not distinct from old.time_zone then
    new.time_zone := coalesce(public.time_zone_for_state(new.address_state), old.time_zone);
  end if;
  return new;
end;
$$;

revoke all on function public.set_farm_time_zone() from public, anon, authenticated;

create trigger farms_set_time_zone
  before insert or update of address_state on public.farms
  for each row execute function public.set_farm_time_zone();

-- Existing farms get the zone for their state.
update public.farms
set time_zone = public.time_zone_for_state(address_state)
where time_zone is null and address_state is not null;

-- A farm that has finished setup always has a zone. Setup's Location step
-- sets the state, and so the zone, before setup can finish.
do $$
begin
  if exists (select 1 from public.farms where setup_at is not null and time_zone is null) then
    raise exception 'A farm that has finished setup has a state with no known US time zone'
      using hint = 'Set address_state to a US state name, such as California, then run this migration again.';
  end if;
end;
$$;

alter table public.farms
  add constraint farms_time_zone_after_setup check (setup_at is null or time_zone is not null);

-- The farm reads its zone and may change it. Columns are granted by name
-- (GLE-149).
grant select (time_zone) on public.farms to authenticated;
grant update (time_zone) on public.farms to authenticated;
