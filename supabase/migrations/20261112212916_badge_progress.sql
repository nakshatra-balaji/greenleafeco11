-- A farm's badge progress (docs/api.md §6.3; badges plan step 2.1): for each
-- active badge type, its criteria with where the farm stands on each, and the
-- farm's current badge. The rule for which approvals count is shared with
-- badge issuing, so the progress a farm sees matches what earns the badge.

-- A farm's latest counting approval for each active criterion of a badge
-- type: decided within the type's duration_months and, if p_after is given,
-- after it. Used by issue_badge_if_complete and my_badge_progress only.
create function public.counting_badge_approvals(
  p_farm_id uuid,
  p_badge_type_id uuid,
  p_after timestamptz
)
returns table (criteria_id uuid, submission_id uuid, decided_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (s.criteria_id) s.criteria_id, s.id, d.submitted_at
  from public.evidence_submissions s
  join public.criteria c on c.id = s.criteria_id
  join public.badge_types t on t.id = c.badge_type_id
  join public.review_decisions d
    on d.evidence_submission_id = s.id and d.decision = 'approved'
  where s.farm_id = p_farm_id
    and s.status = 'approved'
    and c.badge_type_id = p_badge_type_id
    and c.active
    and d.submitted_at > now() - make_interval(months => t.duration_months)
    and (p_after is null or d.submitted_at > p_after)
  order by s.criteria_id, d.submitted_at desc, s.id;
$$;

revoke execute on function public.counting_badge_approvals(uuid, uuid, timestamptz)
  from public, anon, authenticated;

-- Replaces the function from issue_badges: the same rules, now reading the
-- counting approvals through counting_badge_approvals.
create or replace function public.issue_badge_if_complete(p_farm_id uuid, p_badge_type_id uuid)
returns public.badges
language plpgsql
security definer
set search_path = ''
as $$
declare
  badge_type public.badge_types;
  badge public.badges;
  counts_after timestamptz;
  term_start timestamptz;
  needed integer;
  approvals uuid[];
begin
  -- One request per farm and badge type at a time. Two reviewers approving
  -- the last two criteria at once each wait here, and the later one's check
  -- below sees the earlier one's approval, so exactly one badge is issued.
  perform pg_advisory_xact_lock(hashtext('green_leaf_badge:' || p_farm_id || ':' || p_badge_type_id));

  select * into badge_type from public.badge_types where id = p_badge_type_id and active;
  if not found then
    return null;
  end if;

  select count(*) into needed from public.criteria
  where badge_type_id = p_badge_type_id and active;
  if needed = 0 then
    return null;
  end if;

  select max(revoked_at) into counts_after from public.badges
  where farm_id = p_farm_id and badge_type_id = p_badge_type_id and status = 'revoked';

  select * into badge from public.badges
  where farm_id = p_farm_id and badge_type_id = p_badge_type_id
    and status = 'valid' and expires_at > now()
  for update;

  if badge.id is not null then
    select max(d.submitted_at) into term_start
    from public.badge_submissions bs
    join public.review_decisions d
      on d.evidence_submission_id = bs.evidence_submission_id and d.decision = 'approved'
    where bs.badge_id = badge.id;
    -- greatest() ignores nulls.
    counts_after := greatest(counts_after, coalesce(term_start, badge.granted_at));
  end if;

  select array_agg(a.submission_id) into approvals
  from public.counting_badge_approvals(p_farm_id, p_badge_type_id, counts_after) a;

  if approvals is null or cardinality(approvals) < needed then
    return null;
  end if;

  if badge.id is null then
    insert into public.badges (farm_id, badge_type_id, granted_at, expires_at)
    values (p_farm_id, p_badge_type_id, now(), now() + make_interval(months => badge_type.duration_months))
    returning * into badge;
  else
    update public.badges
    set expires_at = now() + make_interval(months => badge_type.duration_months)
    where id = badge.id
    returning * into badge;
    delete from public.badge_submissions where badge_id = badge.id;
  end if;

  insert into public.badge_submissions (badge_id, evidence_submission_id)
  select badge.id, unnest(approvals);

  return badge;
end;
$$;

-- The signed-in farm's progress toward each active badge type, in the
-- Badges tab's order. Other roles, and a farm account with no farm yet, get
-- an empty list. For each type:
--   - badge: the farm's most recently issued badge of the type, as valid or
--     expired, or null if it has none or that badge was revoked;
--   - criteria: each active criterion with the farm's counting approval, if
--     any (within the type's duration and after its last revocation), and
--     its open submission, if any.
create function public.my_badge_progress()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', t.id,
    'name', t.name,
    'description', t.description,
    'icon', t.icon,
    'position', t.position,
    'duration_months', t.duration_months,
    'badge', case
      when latest.id is null or latest.status = 'revoked' then null
      else jsonb_build_object(
        'public_id', latest.public_id,
        'status', case when latest.expires_at > now() then 'valid' else 'expired' end,
        'granted_at', latest.granted_at,
        'expires_at', latest.expires_at
      )
    end,
    'criteria', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id,
        'name', c.name,
        'approved_submission_id', a.submission_id,
        'open_submission', (
          select jsonb_build_object('id', s.id, 'status', s.status)
          from public.evidence_submissions s
          where s.farm_id = farm.id and s.criteria_id = c.id
            and s.status in ('draft', 'submitted', 'needs_clarification')
          limit 1
        )
      ) order by c.name, c.id), '[]'::jsonb)
      from public.criteria c
      left join public.counting_badge_approvals(farm.id, t.id, revoked.last_at) a
        on a.criteria_id = c.id
      where c.badge_type_id = t.id and c.active
    )
  ) order by t.position), '[]'::jsonb)
  from (
    select f.id
    from public.farms f
    join public.profiles p on p.id = f.profile_id
    where f.profile_id = (select auth.uid()) and p.role = 'farm'
  ) farm
  cross join public.badge_types t
  left join lateral (
    select max(b.revoked_at) as last_at
    from public.badges b
    where b.farm_id = farm.id and b.badge_type_id = t.id and b.status = 'revoked'
  ) revoked on true
  left join lateral (
    select b.*
    from public.badges b
    where b.farm_id = farm.id and b.badge_type_id = t.id
    order by b.granted_at desc, b.id
    limit 1
  ) latest on true
  where t.active;
$$;

revoke execute on function public.my_badge_progress() from public, anon;
grant execute on function public.my_badge_progress() to authenticated;
