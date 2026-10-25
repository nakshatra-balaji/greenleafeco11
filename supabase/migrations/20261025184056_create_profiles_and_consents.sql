-- Profiles and data-collection consents, as specified in docs/data-model.md.
-- The sign-up trigger that fills them comes in a later migration
-- (docs/auth-implementation-plan.md, step 2.2).

create type public.user_role as enum ('farm', 'community_member', 'reviewer', 'admin');
create type public.consent_type as enum ('data_collection_consent');

-- Keeps updated_at current on every update. Shared by all tables with that column.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  role public.user_role not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  type public.consent_type not null,
  version text not null,
  granted_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index consents_profile_id_idx on public.consents (profile_id);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger consents_set_updated_at
  before update on public.consents
  for each row execute function public.set_updated_at();

-- Deny all client access until the policies in step 2.3 grant it.
alter table public.profiles enable row level security;
alter table public.consents enable row level security;
