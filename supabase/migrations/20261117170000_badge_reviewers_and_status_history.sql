-- Approving reviewers on badges, and a history of manual badge status
-- changes (iteration plan 4B and 4C; badges plan, later admin work; project
-- owner's decisions, 2026-11-17).
--
-- 4B: each of a badge's links to the approved submissions it was issued or
-- renewed from records the approving review, its reviewer, and when. The
-- owning farm and administrators read the reviewers' names; public
-- verification still names no reviewer.
--
-- 4C: every manual status change is kept in badge_status_changes, append-only,
-- with the administrator, the reason, and the date, which is when the
-- administrator acts. Administrators can now expire a valid badge early as
-- well as revoke it. Either way, the farm's approvals from before the change
-- stop counting toward that badge type, so it resubmits; an expired badge
-- verifies as expired rather than revoked.

-- 4B: approving reviewers ------------------------------------------------------

alter table public.badge_submissions
  add column review_decision_id uuid references public.review_decisions (id) on delete cascade,
  -- Like review_decisions.reviewer_id, it keeps the reviewer's account from
  -- being deleted.
  add column approved_by uuid references public.profiles (id) on delete restrict,
  add column approved_at timestamptz;

-- Existing links get the approval of their submission.
update public.badge_submissions bs
set review_decision_id = d.id, approved_by = d.reviewer_id, approved_at = d.submitted_at
from (
  select distinct on (evidence_submission_id) id, evidence_submission_id, reviewer_id, submitted_at
  from public.review_decisions
  where decision = 'approved'
  order by evidence_submission_id, submitted_at desc, id desc
) d
where d.evidence_submission_id = bs.evidence_submission_id;

alter table public.badge_submissions
  alter column review_decision_id set not null,
  alter column approved_by set not null,
  alter column approved_at set not null;

create index badge_submissions_approved_by_idx on public.badge_submissions (approved_by);

-- Each link takes its approval from the submission's approved review,
-- whatever the insert gives, so a badge can't be linked to anything a
-- reviewer didn't approve. Errors: 23514 a submission with no approval.
create function public.fill_badge_submission_approval()
returns trigger
language plpgsql
-- Reads review decisions, which farms can't.
security definer
set search_path = ''
as $$
declare
  decision public.review_decisions;
begin
  select d.* into decision from public.review_decisions d
  where d.evidence_submission_id = new.evidence_submission_id and d.decision = 'approved'
  order by d.submitted_at desc, d.id desc
  limit 1;
  if not found then
    raise exception 'A badge can be linked only to an approved submission' using errcode = '23514';
  end if;

  new.review_decision_id := decision.id;
  new.approved_by := decision.reviewer_id;
  new.approved_at := decision.submitted_at;
  return new;
end;
$$;

revoke all on function public.fill_badge_submission_approval() from public, anon, authenticated;

create trigger badge_submissions_fill_approval
  before insert or update on public.badge_submissions
  for each row execute function public.fill_badge_submission_approval();

-- Farms read their badges' links directly, but not reviewers' IDs, as with
-- review decisions; names come through badge_approvals() below.
revoke select on public.badge_submissions from authenticated;
grant select (badge_id, evidence_submission_id, review_decision_id, approved_at) on public.badge_submissions to authenticated;

-- 4C: status history -----------------------------------------------------------

create table public.badge_status_changes (
  id uuid primary key default gen_random_uuid(),
  badge_id uuid not null references public.badges (id) on delete cascade,
  -- The status shown before and after: a valid badge becomes revoked or
  -- expired, and an expired one can still be revoked. Expired isn't a stored
  -- status; it's worked out from expires_at.
  from_status text not null check (from_status in ('valid', 'expired')),
  to_status text not null check (to_status in ('revoked', 'expired')),
  reason text not null check (btrim(reason) <> ''),
  -- The administrator. Null only for a revocation made by SQL before this
  -- table existed. Keeps the account from being deleted, as reviewers' do.
  changed_by uuid references public.profiles (id) on delete restrict,
  -- When the change took effect, which is when the administrator made it
  -- (decided 2026-11-17).
  effective_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index badge_status_changes_badge_id_idx on public.badge_status_changes (badge_id);
create index badge_status_changes_changed_by_idx on public.badge_status_changes (changed_by);

-- Every badge revoked so far, with the administrator the audit log recorded
-- for it, where there is one.
insert into public.badge_status_changes (badge_id, from_status, to_status, reason, changed_by, effective_at, created_at)
select b.id, case when b.expires_at <= b.revoked_at then 'expired' else 'valid' end, 'revoked', b.revoked_reason,
  (select l.profile_id from audit.audit_log l
    where l.table_name = 'badges' and l.record_id = b.id and l.action = 'update'
      and l.new_data ->> 'status' = 'revoked' and l.old_data ->> 'status' = 'valid'
    order by l.changed_at desc limit 1),
  b.revoked_at, b.revoked_at
from public.badges b
where b.status = 'revoked';

-- Append-only: never changed, and deleted only with its badge. Errors: 55000.
create function public.keep_badge_status_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    raise exception 'A badge''s status history can''t be changed' using errcode = '55000';
  end if;
  -- The badge is gone when its deletion reaches its history.
  if exists (select 1 from public.badges where id = old.badge_id) then
    raise exception 'A badge''s status history goes only with the badge' using errcode = '55000';
  end if;
  return old;
end;
$$;

revoke all on function public.keep_badge_status_changes() from public, anon, authenticated;

create trigger badge_status_changes_append_only
  before update or delete on public.badge_status_changes
  for each row execute function public.keep_badge_status_changes();

-- Administrators read the history; everyone else reads none. Written only by
-- revoke_badge() and expire_badge().
alter table public.badge_status_changes enable row level security;

create policy "Administrators read badge status history"
  on public.badge_status_changes for select
  to authenticated
  using (exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin'));

revoke all on public.badge_status_changes from anon, authenticated;
grant select on public.badge_status_changes to authenticated;

create trigger badge_status_changes_audit after insert or update or delete on public.badge_status_changes
  for each row execute function audit.log_change('badge_id');

-- When the farm last had a badge of the type revoked or expired early. Its
-- approvals from before then don't count toward that type. Used by
-- issue_badge_if_complete and my_badge_progress only.
create function public.last_manual_badge_change(p_farm_id uuid, p_badge_type_id uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  -- greatest() ignores nulls. revoked_at also covers a revocation made by SQL.
  select greatest(
    (select max(b.revoked_at) from public.badges b
      where b.farm_id = p_farm_id and b.badge_type_id = p_badge_type_id and b.status = 'revoked'),
    (select max(h.effective_at) from public.badge_status_changes h
      join public.badges b on b.id = h.badge_id
      where b.farm_id = p_farm_id and b.badge_type_id = p_badge_type_id)
  );
$$;

revoke execute on function public.last_manual_badge_change(uuid, uuid) from public, anon, authenticated;

-- Revoking now records the change in the history, with the administrator.
-- Otherwise unchanged from 20261111234223_revoke_and_verify_badges.sql.
-- Errors:
--   42501 not an administrator, or no such badge (FORBIDDEN)
--   22023 no reason given (VALIDATION_FAILED)
--   55000 the badge is already revoked (INVALID_STATE_TRANSITION)
create or replace function public.revoke_badge(p_badge_id uuid, p_reason text)
returns public.badges
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(p_reason), '');
  badge public.badges;
  was text;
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
  was := case when badge.expires_at <= now() then 'expired' else 'valid' end;

  update public.badges
  set status = 'revoked', revoked_at = now(), revoked_reason = v_reason
  where id = badge.id
  returning * into badge;

  -- An expired badge can still be revoked.
  insert into public.badge_status_changes (badge_id, from_status, to_status, reason, changed_by, effective_at)
  values (badge.id, was, 'revoked', v_reason, auth.uid(), badge.revoked_at);

  return badge;
end;
$$;

-- An administrator expires a valid badge early, with a reason (iteration
-- plan 4C, decided 2026-11-17). Its expiry moves to now, so it verifies as
-- expired, and the change is recorded in the history. As with revoking, the
-- farm's approvals from before it don't count toward the type, so it
-- resubmits. Errors:
--   42501 not an administrator, or no such badge (FORBIDDEN)
--   22023 no reason given (VALIDATION_FAILED)
--   55000 the badge is revoked or has already expired (INVALID_STATE_TRANSITION)
create function public.expire_badge(p_badge_id uuid, p_reason text)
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
    raise exception 'This badge is revoked' using errcode = '55000';
  end if;
  if badge.expires_at <= now() then
    raise exception 'This badge has already expired' using errcode = '55000';
  end if;

  update public.badges
  set expires_at = now()
  where id = badge.id
  returning * into badge;

  insert into public.badge_status_changes (badge_id, from_status, to_status, reason, changed_by, effective_at)
  values (badge.id, 'valid', 'expired', v_reason, auth.uid(), badge.expires_at);

  return badge;
end;
$$;

revoke execute on function public.expire_badge(uuid, text) from public, anon;
grant execute on function public.expire_badge(uuid, text) to authenticated;

-- Reading ----------------------------------------------------------------------

-- A badge's approvals: each criterion it was issued or last renewed for, at
-- the version approved, when, and by which reviewer. For the owning farm and
-- administrators only; public verification names no reviewer (decided
-- 2026-11-17). Errors: 42501 anyone else, or no such badge.
create function public.badge_approvals(p_public_id uuid)
returns table (
  criteria_id uuid,
  criterion_name text,
  criteria_version integer,
  approved_at timestamptz,
  reviewer_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_badge_id uuid;
begin
  select b.id into v_badge_id from public.badges b
  where b.public_id = p_public_id
    and (
      exists (select 1 from public.farms f where f.id = b.farm_id and f.profile_id = auth.uid())
      or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
    );
  if v_badge_id is null then
    raise exception 'Badge not found' using errcode = '42501';
  end if;

  return query
  select c.id, c.name, s.criteria_version, bs.approved_at, r.name
  from public.badge_submissions bs
  join public.evidence_submissions s on s.id = bs.evidence_submission_id
  join public.criteria c on c.id = s.criteria_id
  join public.profiles r on r.id = bs.approved_by
  where bs.badge_id = v_badge_id
  order by c.name, c.id;
end;
$$;

revoke execute on function public.badge_approvals(uuid) from public, anon;
grant execute on function public.badge_approvals(uuid) to authenticated;

-- A badge's manual status changes, newest first, with the administrator's
-- name. Administrators only. Errors: 42501 anyone else, or no such badge.
create function public.badge_status_history(p_public_id uuid)
returns table (
  id uuid,
  from_status text,
  to_status text,
  reason text,
  effective_at timestamptz,
  changed_by_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_badge_id uuid;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') then
    raise exception 'Administrator account required' using errcode = '42501';
  end if;
  select b.id into v_badge_id from public.badges b where b.public_id = p_public_id;
  if v_badge_id is null then
    raise exception 'Badge not found' using errcode = '42501';
  end if;

  return query
  select h.id, h.from_status, h.to_status, h.reason, h.effective_at, p.name
  from public.badge_status_changes h
  left join public.profiles p on p.id = h.changed_by
  where h.badge_id = v_badge_id
  order by h.effective_at desc, h.id desc;
end;
$$;

revoke execute on function public.badge_status_history(uuid) from public, anon;
grant execute on function public.badge_status_history(uuid) to authenticated;

-- Issuing ----------------------------------------------------------------------

-- Issuing now ignores approvals from before an early expiry, as it does those
-- from before a revocation. Otherwise unchanged from
-- 20261112212916_badge_progress.sql.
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

  -- Approvals from before the farm's last revocation or early expiry of this
  -- type don't count.
  counts_after := public.last_manual_badge_change(p_farm_id, p_badge_type_id);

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

-- A farm's progress likewise counts only approvals after its last revocation
-- or early expiry of each type. Otherwise unchanged from
-- 20261112212916_badge_progress.sql.
create or replace function public.my_badge_progress()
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
  cross join lateral (
    select public.last_manual_badge_change(farm.id, t.id) as last_at
  ) revoked
  left join lateral (
    select b.*
    from public.badges b
    where b.farm_id = farm.id and b.badge_type_id = t.id
    order by b.granted_at desc, b.id
    limit 1
  ) latest on true
  where t.active;
$$;

-- The audit log -----------------------------------------------------------------

-- Reading the log as events now counts a status change as part of its
-- badge's event. Otherwise unchanged from
-- 20261117160000_volunteer_terms_versions.sql.
create or replace function public.admin_audit_events(
  p_types text[] default null,
  p_search text default null,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_limit integer default 20,
  p_before_at timestamptz default null,
  p_before_id uuid default null,
  p_event_id uuid default null
)
returns table (
  event_id uuid,
  event_type text,
  occurred_at timestamptz,
  actor_id uuid,
  actor_name text,
  actor_role public.user_role,
  subject_kind text,
  subject_id uuid,
  subject_name text,
  farm_id uuid,
  farm_name text,
  member_id uuid,
  member_name text,
  changes jsonb,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  search_text text := nullif(lower(btrim(p_search)), '');
  event_transaction xid8;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') then
    raise exception 'Administrator account required' using errcode = '42501';
  end if;
  if p_types is not null and not p_types <@ array[
    'accounts', 'invitations', 'farms', 'products', 'criteria', 'evidence', 'reviews', 'badges',
    'volunteering', 'tokens'
  ] then
    raise exception 'Unknown event type' using errcode = '22023';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 101 then
    raise exception 'The limit must be between 1 and 101' using errcode = '22023';
  end if;
  if length(search_text) > 100 then
    raise exception 'Search for at most 100 characters' using errcode = '22023';
  end if;
  if p_from is not null and p_to is not null and p_from >= p_to then
    raise exception 'The date range must end after it starts' using errcode = '22023';
  end if;
  if (p_before_at is null) <> (p_before_id is null) then
    raise exception 'A cursor needs both its time and its ID' using errcode = '22023';
  end if;

  if p_event_id is not null then
    select l.transaction_id into event_transaction from audit.audit_log l where l.id = p_event_id;
    if not found then
      return;
    end if;
  end if;

  return query
  with logged as (
    select l.id, l.profile_id, l.table_name, l.action, l.old_data, l.new_data, l.transaction_id, l.changed_at,
      case l.table_name
        when 'profiles' then 'profile'
        when 'consents' then 'profile'
        when 'invitations' then 'invitation'
        when 'farms' then 'farm'
        when 'products' then 'product'
        when 'criteria' then 'criterion'
        when 'evidence_fields' then 'criterion'
        when 'badge_types' then 'badge_type'
        when 'evidence_submissions' then 'submission'
        when 'evidence_submission_fields' then 'submission'
        when 'review_decisions' then 'submission'
        when 'badges' then 'badge'
        when 'badge_submissions' then 'badge'
        when 'badge_status_changes' then 'badge'
        when 'volunteer_opportunities' then 'opportunity'
        when 'volunteer_opportunity_terms' then 'opportunity'
        when 'volunteer_signups' then 'signup'
        when 'token_transactions' then 'token'
      end as kind,
      -- Answers are logged against their submission and a badge's links
      -- against their badge already.
      case l.table_name
        when 'consents' then (coalesce(l.new_data, l.old_data) ->> 'profile_id')::uuid
        when 'evidence_fields' then (coalesce(l.new_data, l.old_data) ->> 'criteria_id')::uuid
        when 'review_decisions' then (coalesce(l.new_data, l.old_data) ->> 'evidence_submission_id')::uuid
        else l.record_id
      end as subject
    from audit.audit_log l
    where (event_transaction is null or l.transaction_id = event_transaction)
      and (p_from is null or l.changed_at >= p_from)
      and (p_to is null or l.changed_at < p_to)
  ),
  grouped as (
    select
      (array_agg(g.id order by g.changed_at, g.id))[1] as e_id,
      min(g.changed_at) as e_at,
      g.profile_id as e_actor,
      g.kind as e_kind,
      g.subject as e_subject,
      bool_or(g.table_name = 'review_decisions') as e_reviewed,
      jsonb_agg(jsonb_build_object(
        'table', g.table_name,
        'action', g.action,
        'label', case g.table_name
          when 'evidence_fields' then coalesce(g.new_data, g.old_data) ->> 'label'
          when 'evidence_submission_fields' then audit.row_data('evidence_fields',
            (coalesce(g.new_data, g.old_data) ->> 'evidence_field_id')::uuid) ->> 'label'
          when 'badge_submissions' then audit.row_data('criteria', (audit.row_data('evidence_submissions',
            (coalesce(g.new_data, g.old_data) ->> 'evidence_submission_id')::uuid) ->> 'criteria_id')::uuid) ->> 'name'
        end,
        'fields', audit.changed_fields(g.table_name, g.old_data, g.new_data)
      ) order by g.changed_at, g.id) as e_changes
    from logged g
    group by g.transaction_id, g.profile_id, g.kind, g.subject
  ),
  described as (
    select e.*,
      case e.e_kind
        when 'profile' then 'accounts'
        when 'invitation' then 'invitations'
        when 'farm' then 'farms'
        when 'product' then 'products'
        when 'criterion' then 'criteria'
        when 'badge_type' then 'criteria'
        when 'submission' then case when e.e_reviewed then 'reviews' else 'evidence' end
        when 'badge' then 'badges'
        when 'opportunity' then 'volunteering'
        when 'signup' then 'volunteering'
        else 'tokens'
      end as e_type,
      audit.row_data(case e.e_kind
        when 'profile' then 'profiles'
        when 'invitation' then 'invitations'
        when 'farm' then 'farms'
        when 'product' then 'products'
        when 'criterion' then 'criteria'
        when 'badge_type' then 'badge_types'
        when 'submission' then 'evidence_submissions'
        when 'badge' then 'badges'
        when 'opportunity' then 'volunteer_opportunities'
        when 'signup' then 'volunteer_signups'
        else 'token_transactions'
      end, e.e_subject) as e_row
    from grouped e
  ),
  labeled as (
    select d.e_id, d.e_at, d.e_actor, d.e_kind, d.e_subject, d.e_type, d.e_changes,
      actor_profile.name as a_name,
      actor_profile.role as a_role,
      case d.e_kind
        when 'profile' then subject_profile.name
        when 'invitation' then d.e_row ->> 'name'
        when 'farm' then d.e_row ->> 'farm_name'
        when 'product' then d.e_row ->> 'name'
        when 'criterion' then d.e_row ->> 'name'
        when 'badge_type' then d.e_row ->> 'name'
        when 'submission' then audit.row_data('criteria', (d.e_row ->> 'criteria_id')::uuid) ->> 'name'
        when 'badge' then audit.row_data('badge_types', (d.e_row ->> 'badge_type_id')::uuid) ->> 'name'
        when 'opportunity' then d.e_row ->> 'title'
        else coalesce(o.opportunity ->> 'title',
          audit.row_data('products', (d.e_row ->> 'product_id')::uuid) ->> 'name')
      end as s_name,
      fr.farm_ref as f_id,
      audit.row_data('farms', fr.farm_ref) ->> 'farm_name' as f_name,
      mr.member_ref as m_id,
      member_profile.name as m_name
    from described d
    left join public.profiles actor_profile on actor_profile.id = d.e_actor
    left join public.profiles subject_profile on d.e_kind = 'profile' and subject_profile.id = d.e_subject
    cross join lateral (
      select case d.e_kind
        when 'signup' then audit.row_data('volunteer_opportunities', (d.e_row ->> 'volunteer_opportunity_id')::uuid)
        when 'token' then audit.row_data('volunteer_opportunities', (audit.row_data('volunteer_signups',
          (d.e_row ->> 'volunteer_signup_id')::uuid) ->> 'volunteer_opportunity_id')::uuid)
      end as opportunity
    ) o
    cross join lateral (
      select case d.e_kind
        when 'farm' then d.e_subject
        when 'profile' then (select f.id from public.farms f where f.profile_id = d.e_subject)
        when 'signup' then (o.opportunity ->> 'farm_id')::uuid
        else (d.e_row ->> 'farm_id')::uuid
      end as farm_ref
    ) fr
    cross join lateral (
      select case when d.e_kind in ('signup', 'token') then (d.e_row ->> 'profile_id')::uuid end as member_ref
    ) mr
    left join public.profiles member_profile on member_profile.id = mr.member_ref
  ),
  matching as (
    select m.* from labeled m
    where (p_event_id is null or m.e_id = p_event_id)
      and (p_types is null or cardinality(p_types) = 0 or m.e_type = any (p_types))
      and (search_text is null
        or position(search_text in lower(concat_ws(' ', m.a_name, m.s_name, m.f_name, m.m_name))) > 0)
  )
  select m.e_id, m.e_type, m.e_at, m.e_actor, m.a_name, m.a_role, m.e_kind, m.e_subject, m.s_name,
    m.f_id, m.f_name, m.m_id, m.m_name, m.e_changes,
    (select count(*) from matching)
  from matching m
  where p_before_at is null or (m.e_at, m.e_id) < (p_before_at, p_before_id)
  order by m.e_at desc, m.e_id desc
  limit p_limit;
end;
$$;
