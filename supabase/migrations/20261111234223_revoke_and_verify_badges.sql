-- Revoking a badge and verifying one (docs/api.md §5.2 and §6.7; badges plan
-- step 1.3).

-- An administrator revokes a badge, with a reason. The badge is kept and
-- verifies as revoked; the reason is never shown publicly. Approvals from
-- before the revocation stop counting toward a new badge of the type
-- (issue_badge_if_complete). Errors:
--   42501 not an administrator, or no such badge (FORBIDDEN)
--   22023 no reason given (VALIDATION_FAILED)
--   55000 the badge is already revoked (INVALID_STATE_TRANSITION)
create function public.revoke_badge(p_badge_id uuid, p_reason text)
returns public.badges
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(p_reason), '');
  badge public.badges;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise exception 'Administrator account required' using errcode = '42501';
  end if;
  if v_reason is null then
    raise exception 'A reason is required' using errcode = '22023';
  end if;

  select * into badge from public.badges where id = p_badge_id for update;
  if not found then
    raise exception 'Badge not found' using errcode = '42501';
  end if;
  if badge.status = 'revoked' then
    raise exception 'This badge is already revoked' using errcode = '55000';
  end if;

  update public.badges
  set status = 'revoked', revoked_at = now(), revoked_reason = v_reason
  where id = badge.id
  returning * into badge;

  return badge;
end;
$$;

revoke execute on function public.revoke_badge(uuid, text) from public, anon;
grant execute on function public.revoke_badge(uuid, text) to authenticated;

-- Anyone, signed in or out, verifies a badge by its public ID. Returns null
-- for an unknown ID, which is also what a deleted farm's badge gives, since
-- its badges are deleted with it. The result has only public details: no
-- internal IDs, street address, contact details, revocation reason, evidence,
-- or reviewer.
create function public.get_public_badge(p_public_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'public_id', b.public_id,
    'status', case
      when b.status = 'revoked' then 'revoked'
      when b.expires_at <= now() then 'expired'
      else 'valid'
    end,
    'badge_type', t.name,
    'granted_at', b.granted_at,
    'expires_at', b.expires_at,
    'revoked_at', b.revoked_at,
    'farm', jsonb_build_object(
      'farm_name', f.farm_name,
      'public_location', jsonb_build_object('city', f.address_city, 'state', f.address_state)
    ),
    -- The criteria the badge was issued or last renewed for, at the versions
    -- approved.
    'criteria', coalesce((
      select jsonb_agg(jsonb_build_object('name', c.name, 'version', s.criteria_version) order by c.name, c.id)
      from public.badge_submissions bs
      join public.evidence_submissions s on s.id = bs.evidence_submission_id
      join public.criteria c on c.id = s.criteria_id
      where bs.badge_id = b.id
    ), '[]'::jsonb)
  )
  from public.badges b
  join public.badge_types t on t.id = b.badge_type_id
  join public.farms f on f.id = b.farm_id
  where b.public_id = p_public_id;
$$;

revoke execute on function public.get_public_badge(uuid) from public;
grant execute on function public.get_public_badge(uuid) to anon, authenticated;
