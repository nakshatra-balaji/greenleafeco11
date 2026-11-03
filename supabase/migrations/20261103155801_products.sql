-- Products a farm offers, priced in that farm's tokens (docs/data-model.md),
-- managed from the farm dashboard. Replaces GLE-105's unpriced
-- produce_selections, and removes product selection from farm setup (team
-- decision, 2026-11-03).

-- The prototype's product chips, plus Other for anything else.
create type public.product_category as enum (
  'vegetables', 'fruits', 'grains', 'dairy', 'eggs', 'honey', 'herbs',
  'flowers', 'meat', 'poultry', 'other'
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  -- Deleted with its farm, so deleting an account still works. When token
  -- exchanges reference products, exchanged products need protecting instead.
  farm_id uuid not null references public.farms (id) on delete cascade,
  name text not null check (btrim(name) <> ''),
  category public.product_category not null,
  -- How many of the owning farm's tokens the product can be exchanged for.
  token_value integer not null check (token_value > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index products_farm_id_idx on public.products (farm_id);

create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- A farm manages only its own farm's products. Nobody else has access yet;
-- the public listing comes with farm discovery.
alter table public.products enable row level security;

create policy "Farm users can read their own products"
  on public.products for select
  to authenticated
  using (farm_id in (select id from public.farms where profile_id = (select auth.uid())));

create policy "Farm users can add products to their own farm"
  on public.products for insert
  to authenticated
  with check (farm_id in (select id from public.farms where profile_id = (select auth.uid())));

create policy "Farm users can update their own products"
  on public.products for update
  to authenticated
  using (farm_id in (select id from public.farms where profile_id = (select auth.uid())))
  with check (farm_id in (select id from public.farms where profile_id = (select auth.uid())));

create policy "Farm users can delete their own products"
  on public.products for delete
  to authenticated
  using (farm_id in (select id from public.farms where profile_id = (select auth.uid())));

-- Column privileges: a product can't be moved to another farm once created.
revoke all on public.products from anon, authenticated;
grant select, delete on public.products to authenticated;
grant insert (farm_id, name, category, token_value) on public.products to authenticated;
grant update (name, category, token_value) on public.products to authenticated;

-- Replaces complete_farm_setup from farm_setup: setup no longer collects
-- product selections, so completion checks only the location.
create or replace function public.complete_farm_setup(p_description text default null)
returns public.farms
language plpgsql security definer set search_path = ''
as $$
declare farm public.farms;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'farm') then
    raise exception 'Farm account required' using errcode = '42501';
  end if;
  select * into farm from public.farms where profile_id = auth.uid() for update;
  if not found then
    raise exception 'Create your farm first' using errcode = '22023';
  end if;
  -- Serializing on the farm makes completion and retries preserve the first timestamp.
  if farm.setup_at is not null then return farm; end if;
  if nullif(btrim(farm.address_street), '') is null
    or nullif(btrim(farm.address_city), '') is null
    or nullif(btrim(farm.address_state), '') is null
    or nullif(btrim(farm.address_zip), '') is null
  then
    raise exception 'Complete your farm location first' using errcode = '22023';
  end if;
  if length(coalesce(p_description, '')) > 2000 then
    raise exception 'Description must be at most 2000 characters' using errcode = '22023';
  end if;
  update public.farms set description = nullif(btrim(p_description), ''), setup_at = now()
    where id = farm.id returning * into farm;
  return farm;
end;
$$;

-- Products replace the unpriced selections; dropping the column also drops
-- its check and column grant.
alter table public.farms drop column produce_selections;
