-- Administrators list every farm for the view-only Farms area (admin and
-- volunteering plan entry 3.1). Farm table policies remain unchanged: other
-- roles cannot use this function to read another farm.

create function public.admin_farms(
  p_limit integer default 50,
  p_after_name text default null,
  p_after_id uuid default null
)
returns table (
  id uuid,
  public_id uuid,
  farm_name text,
  description text,
  setup_at timestamptz,
  listed_status boolean,
  approval_status boolean,
  approved_at timestamptz,
  contact_person text,
  contact_phone text,
  contact_email text,
  address_street text,
  address_city text,
  address_state text,
  address_zip text,
  time_zone text,
  signed_up_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  ) then
    raise exception 'Administrator account required' using errcode = '42501';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'The page size must be from 1 to 100' using errcode = '22023';
  end if;
  if (p_after_name is null) <> (p_after_id is null) then
    raise exception 'A page cursor needs both farm_name and id' using errcode = '22023';
  end if;

  return query
  select f.id, f.public_id, f.farm_name, f.description, f.setup_at,
    f.listed_status, f.approval_status, f.approved_at, f.contact_person,
    f.contact_phone, f.contact_email, f.address_street, f.address_city,
    f.address_state, f.address_zip, f.time_zone, p.created_at
  from public.farms f
  join public.profiles p on p.id = f.profile_id
  where p_after_id is null or (f.farm_name, f.id) > (p_after_name, p_after_id)
  order by f.farm_name, f.id
  limit p_limit;
end;
$$;

revoke execute on function public.admin_farms(integer, text, uuid) from public, anon;
grant execute on function public.admin_farms(integer, text, uuid) to authenticated;
