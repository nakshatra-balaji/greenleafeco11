-- Farms, as specified in docs/data-model.md. A farm account creates its row
-- on the Contact step of farm setup (docs/api.md §6.1); the access rules that
-- allow that come in a later migration.

create table public.farms (
  id uuid primary key default gen_random_uuid(),
  -- One farm per profile, deleted with it. The unique constraint also indexes it.
  profile_id uuid not null unique references public.profiles (id) on delete cascade,
  farm_name text not null check (btrim(farm_name) <> ''),
  description text,
  -- Set when the whole setup wizard finishes; empty while setup is incomplete.
  setup_at timestamptz,
  -- Changed only by administrators.
  listed_status boolean not null default false,
  approval_status boolean not null default false,
  contact_phone text,
  contact_email text,
  contact_person text,
  address_street text,
  address_city text,
  address_state text,
  address_zip text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger farms_set_updated_at
  before update on public.farms
  for each row execute function public.set_updated_at();

-- Deny all client access until a later migration adds policies.
alter table public.farms enable row level security;
