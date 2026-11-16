-- Administrators approve farms (GLE-149; docs/api.md §6.12; admin plan step
-- 1.1). Farms still can't read other farms, and administrators read them only
-- through the functions below, so no table policy changes.

-- When a farm was approved, and by whom (decided 2026-11-13). Set by the
-- trigger below whenever approval changes, however it changes, so an approval
-- made by SQL is recorded too (with no approver). Farms approved before this
-- migration have no approval time.
alter table public.farms
  add column approved_at timestamptz,
  add column approved_by uuid references public.profiles (id) on delete set null;

alter table public.farms
  add constraint farms_approved_at_requires_approval
    check (approved_at is null or approval_status),
  add constraint farms_approved_by_requires_approved_at
    check (approved_by is null or approved_at is not null);

create index farms_approved_by_idx on public.farms (approved_by);

create function public.record_farm_approval()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.approval_status is distinct from old.approval_status then
    if new.approval_status then
      new.approved_at := now();
      new.approved_by := auth.uid();
    else
      -- Approval is one-way; this is the SQL safeguard (data-model, farms).
      new.approved_at := null;
      new.approved_by := null;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.record_farm_approval() from public, anon, authenticated;

create trigger farms_record_approval
  before insert or update of approval_status on public.farms
  for each row execute function public.record_farm_approval();

-- A farm reads its own row, but not which administrator approved it: staff
-- identities stay hidden from farms, as with review decisions (api.md §4).
-- Clients select farm columns by name (api.md §2.1).
revoke select on public.farms from authenticated;
grant select (
  id, profile_id, farm_name, description, setup_at, listed_status,
  approval_status, approved_at, contact_phone, contact_email, contact_person,
  address_street, address_city, address_state, address_zip, created_at, updated_at
) on public.farms to authenticated;

-- Farms that have finished setup and are waiting for approval, oldest first,
-- with what an administrator needs to check that the farm exists (decided
-- 2026-11-13). One page at a time: pass the last row's setup_at and id to get
-- the next page. Errors:
--   42501 not an administrator (FORBIDDEN)
--   22023 a page size outside 1 to 100, or half a cursor (VALIDATION_FAILED)
create function public.farms_awaiting_approval(
  p_limit integer default 50,
  p_after_setup_at timestamptz default null,
  p_after_id uuid default null
)
returns table (
  id uuid,
  farm_name text,
  contact_person text,
  contact_phone text,
  contact_email text,
  address_street text,
  address_city text,
  address_state text,
  address_zip text,
  description text,
  signed_up_at timestamptz,
  setup_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') then
    raise exception 'Administrator account required' using errcode = '42501';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'The page size must be from 1 to 100' using errcode = '22023';
  end if;
  if (p_after_setup_at is null) <> (p_after_id is null) then
    raise exception 'A page cursor needs both setup_at and id' using errcode = '22023';
  end if;

  return query
  select f.id, f.farm_name, f.contact_person, f.contact_phone, f.contact_email,
    f.address_street, f.address_city, f.address_state, f.address_zip,
    f.description, p.created_at, f.setup_at
  from public.farms f
  join public.profiles p on p.id = f.profile_id
  where f.setup_at is not null
    and not f.approval_status
    and (p_after_id is null or (f.setup_at, f.id) > (p_after_setup_at, p_after_id))
  order by f.setup_at, f.id
  limit p_limit;
end;
$$;

revoke execute on function public.farms_awaiting_approval(integer, timestamptz, uuid) from public, anon;
grant execute on function public.farms_awaiting_approval(integer, timestamptz, uuid) to authenticated;

-- An administrator approves a farm that has finished setup. Approval is
-- one-way. Approving a farm that's already approved changes nothing and
-- returns it, so a retry, or two administrators at once, records the first
-- approval only. Errors:
--   42501 not an administrator, or no such farm (FORBIDDEN)
--   55000 the farm hasn't finished setup (INVALID_STATE_TRANSITION)
create function public.approve_farm(p_farm_id uuid)
returns public.farms
language plpgsql
security definer
set search_path = ''
as $$
declare
  farm public.farms;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise exception 'Administrator account required' using errcode = '42501';
  end if;

  select * into farm from public.farms where id = p_farm_id for update;
  if not found then
    raise exception 'Farm not found' using errcode = '42501';
  end if;
  if farm.approval_status then
    return farm;
  end if;
  if farm.setup_at is null then
    raise exception 'This farm has not finished setup' using errcode = '55000';
  end if;

  update public.farms
  set approval_status = true
  where id = farm.id
  returning * into farm;

  return farm;
end;
$$;

revoke execute on function public.approve_farm(uuid) from public, anon;
grant execute on function public.approve_farm(uuid) to authenticated;
