-- A rationale for every review decision (iteration plan 2B; admin and
-- volunteering plan, step 10; project owner, 2026-11-17). Approving needed no
-- reason before; now every finished decision does, as rejecting and
-- requesting clarification already did. The farm sees an approval's reason as
-- the reviewer's notes, as before.
--
-- Approvals recorded before this have no reason, and no reason can be made up
-- for them, so the new check applies to decisions finished from now on
-- (NOT VALID): existing rows are left as they are. Finished decisions are
-- never changed, so they're never checked again.

alter table public.review_decisions
  drop constraint review_decisions_reason_check,
  add constraint review_decisions_reason_check check (
    decision = 'in_progress' or nullif(btrim(reason), '') is not null
  ) not valid;

-- Recording a decision now needs a reason whatever the outcome. Otherwise
-- unchanged from 20261111233602_issue_badges.sql. Errors:
--   42501 not a reviewer; no such submission; another reviewer holds it
--   22023 an outcome that isn't a decision; no reason
--   55000 no review started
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
  -- Every decision needs a rationale, approval included (iteration plan 2B).
  if v_reason is null then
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
