-- Administrators add and edit badge types, and turn them on or off (admin and
-- volunteering plan entry 2.3; decisions 2026-11-15, simplified 2026-11-16).
-- Badge types changed only by migration until now; nobody writes the table
-- directly, only through the functions below. Reordering and deleting wait
-- for later (plan, Later admin work): a type is turned off, never deleted.

-- Adds a badge type, or edits one, with its name, description, icon, and
-- duration. A new type goes after the others, and starts turned off, like a
-- new criterion, so its criteria can be added before farms see it.
-- A changed duration applies from the next issue or renewal: badges already
-- issued keep their expiry date (decided 2026-11-15).
-- Returns the badge type's ID. Errors:
--   42501 not an administrator, or no such badge type
--   23505 a name another badge type has
--   23514 a blank name, an icon that isn't one of the six, or a duration
--         that isn't at least one month
create function public.save_badge_type(
  p_badge_type_id uuid,
  p_name text,
  p_description text,
  p_icon text,
  p_duration_months integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  badge_type public.badge_types;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise exception 'Administrator account required' using errcode = '42501';
  end if;

  if p_badge_type_id is null then
    -- Two administrators adding at once would otherwise both take the next
    -- position.
    perform pg_advisory_xact_lock(hashtext('green_leaf_badge_type_position'));
    insert into public.badge_types (name, description, icon, position, duration_months, active)
    values (
      btrim(p_name),
      nullif(btrim(p_description), ''),
      p_icon,
      coalesce((select max(position) from public.badge_types), 0) + 1,
      p_duration_months,
      false
    )
    returning * into badge_type;
  else
    update public.badge_types
    set name = btrim(p_name),
        description = nullif(btrim(p_description), ''),
        icon = p_icon,
        duration_months = p_duration_months
    where id = p_badge_type_id
    returning * into badge_type;
    if not found then
      raise exception 'Badge type not found' using errcode = '42501';
    end if;
  end if;

  return badge_type.id;
end;
$$;

revoke execute on function public.save_badge_type(uuid, text, text, text, integer) from public, anon;
grant execute on function public.save_badge_type(uuid, text, text, text, integer) to authenticated;

-- Turns a badge type on or off. An inactive type can't be earned and isn't
-- shown to farms; badges already issued stay verifiable. Repeating it changes
-- nothing. Returns the badge type's ID.
-- Errors: 42501 not an administrator, or no such badge type.
create function public.set_badge_type_active(p_badge_type_id uuid, p_active boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise exception 'Administrator account required' using errcode = '42501';
  end if;

  update public.badge_types set active = p_active
  where id = p_badge_type_id and active is distinct from p_active;
  if not exists (select 1 from public.badge_types where id = p_badge_type_id) then
    raise exception 'Badge type not found' using errcode = '42501';
  end if;
  return p_badge_type_id;
end;
$$;

revoke execute on function public.set_badge_type_active(uuid, boolean) from public, anon;
grant execute on function public.set_badge_type_active(uuid, boolean) to authenticated;
