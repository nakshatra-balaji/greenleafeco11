-- Administrators save criteria and their fields, and turn criteria on or off
-- (admin and volunteering plan entry 2.1; decisions 2026-11-15, simplified
-- 2026-11-16). Criteria were seeded until now; nobody writes these tables
-- directly, only through the functions below.
--
-- Simplified for now: a criterion can be edited until its first submission,
-- counting a farm's unsubmitted draft, since a draft already holds answers to
-- its fields. After that it can only be turned on or off. Versions, the
-- answered-field rules, the badge type lock, and deleting wait for later (plan,
-- Later admin work); the version stays as it is.

-- Whether any farm has started a submission for the criterion.
create function public.criterion_has_submissions(p_criterion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.evidence_submissions where criteria_id = p_criterion_id);
$$;

revoke execute on function public.criterion_has_submissions(uuid) from public, anon, authenticated;

-- Saves a criterion and its fields together, so a criterion is never left
-- half-saved. With no ID it adds a new criterion, inactive until an
-- administrator turns it on (a draft). With an ID it replaces that
-- criterion's details and fields, if no farm has started a submission for it.
-- The fields come as a JSON array of {label, field_type, required, help_text},
-- in display order. An active criterion keeps what turning it on needs.
-- Returns the criterion's ID. Errors:
--   42501 not an administrator, or no such criterion
--   22023 no such badge type; fields that aren't a list; a missing field
--         label or type; an active criterion left without a rubric or field
--   22P02 a field type that isn't image, file, date, or text
--   23514 a blank name or label
--   55000 a farm has started a submission for it
create function public.save_criterion(
  p_criterion_id uuid,
  p_badge_type_id uuid,
  p_name text,
  p_description text,
  p_rubric text,
  p_fields jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  criterion public.criteria;
  field jsonb;
  field_position integer := 0;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise exception 'Administrator account required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.badge_types where id = p_badge_type_id) then
    raise exception 'Choose a badge type' using errcode = '22023';
  end if;
  if p_fields is null or jsonb_typeof(p_fields) <> 'array' then
    raise exception 'The evidence fields must be a list' using errcode = '22023';
  end if;

  if p_criterion_id is null then
    insert into public.criteria (badge_type_id, name, description, rubric, active)
    values (p_badge_type_id, btrim(p_name), nullif(btrim(p_description), ''), nullif(btrim(p_rubric), ''), false)
    returning * into criterion;
  else
    select * into criterion from public.criteria where id = p_criterion_id for update;
    if not found then
      raise exception 'Criterion not found' using errcode = '42501';
    end if;
    if public.criterion_has_submissions(criterion.id) then
      raise exception 'Farms have started submitting evidence for this criterion, so it can only be turned on or off'
        using errcode = '55000';
    end if;
    if criterion.active and (nullif(btrim(p_rubric), '') is null or jsonb_array_length(p_fields) = 0) then
      raise exception 'An active criterion needs a rubric and at least one evidence field' using errcode = '22023';
    end if;

    update public.criteria
    set badge_type_id = p_badge_type_id,
        name = btrim(p_name),
        description = nullif(btrim(p_description), ''),
        rubric = nullif(btrim(p_rubric), '')
    where id = criterion.id
    returning * into criterion;

    -- Nothing answers these fields yet, so they're replaced.
    delete from public.evidence_fields where criteria_id = criterion.id;
  end if;

  for field in select value from jsonb_array_elements(p_fields) loop
    if jsonb_typeof(field) <> 'object' or field ->> 'label' is null or field ->> 'field_type' is null then
      raise exception 'Each evidence field needs a label and a type' using errcode = '22023';
    end if;
    insert into public.evidence_fields (criteria_id, label, field_type, required, position, help_text)
    values (
      criterion.id,
      btrim(field ->> 'label'),
      (field ->> 'field_type')::public.evidence_field_type,
      coalesce((field ->> 'required')::boolean, true),
      field_position,
      nullif(btrim(field ->> 'help_text'), '')
    );
    field_position := field_position + 1;
  end loop;

  return criterion.id;
end;
$$;

revoke execute on function public.save_criterion(uuid, uuid, text, text, text, jsonb) from public, anon;
grant execute on function public.save_criterion(uuid, uuid, text, text, text, jsonb) to authenticated;

-- Turns a criterion on or off, whether or not farms have submitted for it.
-- Turning it on needs a rubric and at least one evidence field (its badge type
-- is always set). Turning it off keeps farms' drafts, which can't be
-- submitted; submissions waiting for review can still be decided; and its
-- approvals stop counting toward a badge. The version doesn't change.
-- Returns the criterion's ID. Errors:
--   42501 not an administrator, or no such criterion
--   22023 turning on a criterion without a rubric or a field
create function public.set_criterion_active(p_criterion_id uuid, p_active boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  criterion public.criteria;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise exception 'Administrator account required' using errcode = '42501';
  end if;

  select * into criterion from public.criteria where id = p_criterion_id for update;
  if not found then
    raise exception 'Criterion not found' using errcode = '42501';
  end if;
  if criterion.active = p_active then
    return criterion.id;
  end if;

  if p_active then
    if nullif(btrim(criterion.rubric), '') is null then
      raise exception 'Add a rubric before turning this criterion on' using errcode = '22023';
    end if;
    if not exists (select 1 from public.evidence_fields where criteria_id = criterion.id) then
      raise exception 'Add at least one evidence field before turning this criterion on' using errcode = '22023';
    end if;
  end if;

  update public.criteria set active = p_active where id = criterion.id;
  return criterion.id;
end;
$$;

revoke execute on function public.set_criterion_active(uuid, boolean) from public, anon;
grant execute on function public.set_criterion_active(uuid, boolean) to authenticated;

-- Every criterion, active or not, for the administrator's Criteria tab, with
-- its fields in order and whether any farm has started a submission for it:
-- the list shows "Draft" for an inactive criterion without one and "Inactive"
-- for one with (decided 2026-11-15). Administrators can't read farms' drafts,
-- so they can't work that out themselves. p_criterion_id gives one criterion.
-- By badge type, then name. Not paged: there's a handful per badge type.
-- Errors: 42501 not an administrator.
create function public.admin_criteria(p_criterion_id uuid default null)
returns table (
  id uuid,
  badge_type_id uuid,
  name text,
  description text,
  rubric text,
  active boolean,
  version integer,
  has_submissions boolean,
  fields jsonb,
  created_at timestamptz,
  updated_at timestamptz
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

  return query
  select c.id, c.badge_type_id, c.name, c.description, c.rubric, c.active, c.version,
    public.criterion_has_submissions(c.id),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', f.id, 'label', f.label, 'field_type', f.field_type, 'required', f.required,
        'position', f.position, 'help_text', f.help_text
      ) order by f.position)
      from public.evidence_fields f where f.criteria_id = c.id
    ), '[]'::jsonb),
    c.created_at, c.updated_at
  from public.criteria c
  join public.badge_types t on t.id = c.badge_type_id
  where p_criterion_id is null or c.id = p_criterion_id
  order by t.position, c.name, c.id;
end;
$$;

revoke execute on function public.admin_criteria(uuid) from public, anon;
grant execute on function public.admin_criteria(uuid) to authenticated;
