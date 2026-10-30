-- Farm produce selections describe operations; they are not priced token products.
alter table public.farms add column produce_selections text[];
alter table public.farms add constraint farms_produce_selections_valid check (
  produce_selections is null or (
    cardinality(produce_selections) between 1 and 50
    and array_position(produce_selections, null) is null
    and array_to_string(produce_selections, '') !~ '^\s*$'
    and not ('' = any(produce_selections))
  )
);
grant update (produce_selections) on public.farms to authenticated;

create function public.complete_farm_setup(p_description text default null)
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
    or coalesce(cardinality(farm.produce_selections), 0) = 0
    or exists (select 1 from unnest(farm.produce_selections) item where nullif(btrim(item), '') is null)
  then
    raise exception 'Complete location and product selections first' using errcode = '22023';
  end if;
  if length(coalesce(p_description, '')) > 2000 then
    raise exception 'Description must be at most 2000 characters' using errcode = '22023';
  end if;
  update public.farms set description = nullif(btrim(p_description), ''), setup_at = now()
    where id = farm.id returning * into farm;
  return farm;
end;
$$;
revoke all on function public.complete_farm_setup(text) from public, anon;
grant execute on function public.complete_farm_setup(text) to authenticated;
