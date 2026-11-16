-- Issuing badges on approval (docs/api.md §6.3, docs/data-model.md badges;
-- badges plan step 1.2). An approval that completes a badge type for a farm
-- issues the farm's badge, or renews the one it holds, in the same
-- transaction as the decision.

-- Issues or renews a farm's badge of one type if the type is complete, and
-- returns the badge, or null if nothing changed. Called only by
-- record_review_decision.
--
-- A type is complete when it's active, has at least one active criterion,
-- and every active criterion has a counting approval from the farm. An
-- approval counts when it was decided:
--   - within the type's duration_months;
--   - after the farm's last revocation of this badge type, so the farm
--     resubmits after a revocation; and
--   - if the farm holds a valid, unexpired badge of the type, after the
--     approvals that badge was issued or last renewed from, so renewing takes
--     every criterion approved again.
-- With no valid, unexpired badge, a complete type issues one. With one, it
-- renews that badge: the expiry moves and its links switch to these
-- approvals, and it keeps its public_id and granted_at.
create function public.issue_badge_if_complete(p_farm_id uuid, p_badge_type_id uuid)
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

  -- The latest counting approval for each active criterion of the type.
  select array_agg(latest.submission_id) into approvals
  from (
    select distinct on (s.criteria_id) s.id as submission_id
    from public.evidence_submissions s
    join public.criteria c on c.id = s.criteria_id
    join public.review_decisions d
      on d.evidence_submission_id = s.id and d.decision = 'approved'
    where s.farm_id = p_farm_id
      and s.status = 'approved'
      and c.badge_type_id = p_badge_type_id
      and c.active
      and d.submitted_at > now() - make_interval(months => badge_type.duration_months)
      and (counts_after is null or d.submitted_at > counts_after)
    order by s.criteria_id, d.submitted_at desc, s.id
  ) latest;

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

revoke execute on function public.issue_badge_if_complete(uuid, uuid) from public, anon, authenticated;

-- Replaces the function from submit_and_review_functions: the same checks
-- and results, and an approval now also issues or renews the farm's badge
-- when it completes the criterion's badge type. A retried decision returns
-- before that, so it issues nothing more. Approval credits no tokens.
create or replace function public.record_review_decision(
  p_submission_id uuid,
  p_decision public.review_decision_outcome,
  p_reason text default null
)
returns public.review_decisions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(p_reason), '');
  submission public.evidence_submissions;
  review public.review_decisions;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'reviewer') then
    raise exception 'Reviewer account required' using errcode = '42501';
  end if;
  if p_decision is null or p_decision = 'in_progress' then
    raise exception 'Choose approved, rejected, or requires_clarification' using errcode = '22023';
  end if;
  if p_decision in ('rejected', 'requires_clarification') and v_reason is null then
    raise exception 'A reason is required' using errcode = '22023';
  end if;

  select * into submission from public.evidence_submissions where id = p_submission_id for update;
  if not found or submission.status = 'draft' then
    raise exception 'Submission not found' using errcode = '42501';
  end if;

  select * into review from public.review_decisions
  where evidence_submission_id = submission.id and decision = 'in_progress';
  if not found then
    select * into review from public.review_decisions
    where evidence_submission_id = submission.id
    order by submitted_at desc, id desc
    limit 1;
    if found and review.reviewer_id = auth.uid() and review.decision = p_decision
      and review.reason is not distinct from v_reason then
      return review;
    end if;
    raise exception 'Start a review of this submission first' using errcode = '55000';
  end if;
  if review.reviewer_id <> auth.uid() then
    raise exception 'Only the reviewer holding this review can decide it' using errcode = '42501';
  end if;

  update public.review_decisions
  set decision = p_decision, reason = v_reason, submitted_at = now()
  where id = review.id
  returning * into review;

  update public.evidence_submissions
  set status = (case p_decision
    when 'approved' then 'approved'
    when 'rejected' then 'rejected'
    else 'needs_clarification'
  end)::public.evidence_submission_status
  where id = submission.id;

  if p_decision = 'approved' then
    perform public.issue_badge_if_complete(
      submission.farm_id,
      (select badge_type_id from public.criteria where id = submission.criteria_id)
    );
  end if;

  return review;
end;
$$;
