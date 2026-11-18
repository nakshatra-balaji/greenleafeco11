-- A farm account's farm on the Users tab (admin and volunteering plan entry
-- 9.2, reached from the Users tab in place of 3.2's Farms list; project
-- owner, 2026-11-18). Listing users now also returns each farm account's farm
-- ID, so an administrator can open the farm's badges from its row and revoke
-- or expire one early (iteration plan 4C). Administrators can't read farms
-- directly, and a profile ID alone doesn't find the farm.
--
-- A new column changes what the function returns, so it's dropped and made
-- again. Otherwise unchanged from 20261117230000_reviewer_access.sql.
--
-- Columns, as before, plus:
--   farm_id  the farm account's farm; null for every other row, and for a
--            farm account that hasn't started setup

drop function public.admin_users(text, public.user_role, text, integer, text, uuid);

create function public.admin_users(
  p_search text default null,
  p_role public.user_role default null,
  p_status text default null,
  p_limit integer default 11,
  p_after_name text default null,
  p_after_id uuid default null
)
returns table (
  id uuid,
  profile_id uuid,
  invitation_id uuid,
  name text,
  person_name text,
  farm_name text,
  farm_id uuid,
  email text,
  role public.user_role,
  status text,
  since timestamptz,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  search_text text := nullif(lower(btrim(p_search)), '');
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') then
    raise exception 'Administrator account required' using errcode = '42501';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 101 then
    raise exception 'The page size must be from 1 to 101' using errcode = '22023';
  end if;
  if (p_after_name is null) <> (p_after_id is null) then
    raise exception 'A page cursor needs both name and id' using errcode = '22023';
  end if;
  if char_length(search_text) > 100 then
    raise exception 'Search for at most 100 characters' using errcode = '22023';
  end if;
  if p_status is not null and p_status not in ('active', 'invited', 'invitation_expired', 'revoked', 'disabled') then
    raise exception 'Unknown status' using errcode = '22023';
  end if;

  return query
  with everyone as (
    -- Accounts, with their invitation if they had one.
    select p.id as row_id, p.id as account_id, i.id as invite_id,
      coalesce(nullif(btrim(f.farm_name), ''), p.name) as shown_name,
      p.name as person, f.farm_name as farm, f.id as farm_ref, lower(u.email::text) as address, p.role as account_role,
      case
        when (i.id is null or i.accepted_at is not null) and p.disabled_at is not null then 'disabled'
        when i.id is null or i.accepted_at is not null then 'active'
        when i.expires_at > now() then 'invited'
        else 'invitation_expired'
      end as account_status,
      case when i.id is not null and i.accepted_at is null then i.updated_at else p.created_at end as since_at
    from public.profiles p
    join auth.users u on u.id = p.id
    left join public.invitations i on i.email = lower(u.email::text)
    left join public.farms f on f.profile_id = p.id
    union all
    -- Invitations not accepted that have no account: revoked ones, whose
    -- profile revoking deleted, and open ones whose login no longer exists.
    -- A revoked one's date is when it was revoked, its last change.
    select i.id, null, i.id, i.name, i.name, null, null, i.email, i.role,
      case
        when i.revoked_at is not null then 'revoked'
        when i.expires_at > now() then 'invited'
        else 'invitation_expired'
      end,
      i.updated_at
    from public.invitations i
    where i.accepted_at is null
      and not exists (
        select 1 from public.profiles p join auth.users u on u.id = p.id
        where lower(u.email::text) = i.email
      )
  ),
  matching as (
    select e.* from everyone e
    where (p_role is null or e.account_role = p_role)
      and (p_status is null or e.account_status = p_status)
      and (search_text is null
        or position(search_text in lower(concat_ws(' ', e.person, e.farm, e.address))) > 0)
  ),
  counted as (
    select m.*, count(*) over () as matched from matching m
  )
  select c.row_id, c.account_id, c.invite_id, c.shown_name, c.person, c.farm, c.farm_ref, c.address,
    c.account_role, c.account_status, c.since_at, c.matched
  from counted c
  where p_after_id is null or (c.shown_name, c.row_id) > (p_after_name, p_after_id)
  order by c.shown_name, c.row_id
  limit p_limit;
end;
$$;

revoke execute on function public.admin_users(text, public.user_role, text, integer, text, uuid) from public, anon;
grant execute on function public.admin_users(text, public.user_role, text, integer, text, uuid) to authenticated;
