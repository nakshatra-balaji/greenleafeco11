-- Listing users for administrators (admin and volunteering plan entry 8.1;
-- iteration plan 1C and 1D; project owner's decisions, 2026-11-17).
--
-- One row per account, and one per invitation that hasn't been accepted:
--   - an account whose invitation is still open shows that invitation's
--     status. Sending an invitation creates the invitee's login and profile at
--     once, so most invitees already have an account;
--   - every other account is active: farms, community members, accepted
--     invitees, and the first administrator, who had no invitation;
--   - an invitation whose login no longer exists still gets a row, so it can
--     be re-sent; an accepted invitation whose account was deleted gets none.
--
-- A farm account is named after its farm, with the contact person's name
-- beside it (decided 2026-11-17), so administrators can find it either way.
-- Email addresses come from Supabase's account table and the invitations,
-- which the app can't read, so neither becomes readable outside this
-- function. Statuses for revoked invitations and disabled reviewers come with
-- entries 8.3 and 8.4.

-- Every user and open invitation, for administrators only. Ordered by name,
-- then row ID, a page at a time: pass the last row's name and ID for the
-- next page. total_count is how many rows the search and filters match,
-- whatever page is asked for.
--
-- Columns:
--   id             the profile's ID, or the invitation's when it has no login
--   profile_id     null when the invitation has no login
--   invitation_id  the account's invitation, if it had one
--   name           the farm's name for a farm account, else the person's
--   person_name    the profile's name, or the invitation's
--   farm_name      for a farm account that has one
--   status         active, invited, or invitation_expired
--   since          when the account was made, or, for an open invitation,
--                  when it was last sent
--
-- Errors:
--   42501 not an administrator
--   22023 a page size outside 1 to 101, half a cursor, a search over 100
--         characters, or an unknown status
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
  if p_status is not null and p_status not in ('active', 'invited', 'invitation_expired') then
    raise exception 'Unknown status' using errcode = '22023';
  end if;

  return query
  with everyone as (
    -- Accounts, with their invitation if they had one.
    select p.id as row_id, p.id as account_id, i.id as invite_id,
      coalesce(nullif(btrim(f.farm_name), ''), p.name) as shown_name,
      p.name as person, f.farm_name as farm, lower(u.email::text) as address, p.role as account_role,
      case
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
    -- Open invitations whose login no longer exists.
    select i.id, null, i.id, i.name, i.name, null, i.email, i.role,
      case when i.expires_at > now() then 'invited' else 'invitation_expired' end,
      i.updated_at
    from public.invitations i
    where i.accepted_at is null
      and not exists (select 1 from auth.users u where lower(u.email::text) = i.email)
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
  select c.row_id, c.account_id, c.invite_id, c.shown_name, c.person, c.farm, c.address,
    c.account_role, c.account_status, c.since_at, c.matched
  from counted c
  where p_after_id is null or (c.shown_name, c.row_id) > (p_after_name, p_after_id)
  order by c.shown_name, c.row_id
  limit p_limit;
end;
$$;

revoke execute on function public.admin_users(text, public.user_role, text, integer, text, uuid) from public, anon;
grant execute on function public.admin_users(text, public.user_role, text, integer, text, uuid) to authenticated;
