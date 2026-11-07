-- Submitting evidence and reviewing it (api.md §6.2 and §6.3; team decisions,
-- 2026-11-04). These functions are the only way a submission's status changes
-- and the only way review decisions are written.
--
-- Every function that changes a submission or its review locks the submission
-- row first, so requests on the same submission run one at a time: two
-- reviewers starting at once get one review and one CONFLICT, and an answer
-- saved while the farm submits waits for the submit to finish.

-- Replaces check_evidence_answer from evidence_submissions: the same rules,
-- but it now locks the submission while checking it. submit_evidence holds
-- that lock, so an answer saved at the same moment waits and then sees the
-- submission's new status, instead of slipping in after the submit's checks.
create or replace function public.check_evidence_answer()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  submission_status public.evidence_submission_status;
  submission_criteria_id uuid;
  field_criteria_id uuid;
  field_type public.evidence_field_type;
begin
  select s.status, s.criteria_id into submission_status, submission_criteria_id
  from public.evidence_submissions s
  where s.id = new.evidence_submission_id
  for key share;
  if not found then
    -- A farm can lock only its open submissions (the update policy), so look
    -- again without the lock to tell a closed submission from a missing one.
    select s.status, s.criteria_id into submission_status, submission_criteria_id
    from public.evidence_submissions s
    where s.id = new.evidence_submission_id;
    if not found then
      raise exception 'Submission not found' using errcode = '42501';
    end if;
  end if;
  if submission_status not in ('draft', 'needs_clarification') then
    raise exception 'This submission can''t be changed now' using errcode = '55000';
  end if;

  select f.criteria_id, f.field_type into field_criteria_id, field_type
  from public.evidence_fields f
  where f.id = new.evidence_field_id;
  if not found or field_criteria_id <> submission_criteria_id then
    raise exception 'That field isn''t part of this submission''s criterion' using errcode = '23514';
  end if;

  if (field_type in ('image', 'file') and (new.text_value is not null or new.date_value is not null))
    or (field_type = 'text' and (new.path is not null or new.date_value is not null))
    or (field_type = 'date' and (new.path is not null or new.text_value is not null)) then
    raise exception 'That answer doesn''t match the field''s type' using errcode = '23514';
  end if;

  return new;
end;
$$;

-- A farm submits its draft, or resubmits after a clarification request.
-- Every required field must be answered: text that isn't blank, a date, or at
-- least one file in the answer's folder in the evidence bucket. Files are
-- counted from Supabase Storage's own records, so removing the last file
-- makes the field unanswered again. (This assumes the evidence bucket doesn't
-- turn on versioning, which would keep old copies as records.) A missing
-- answer fails with the missing field IDs, in form order, in the error's
-- detail. Submitting a submission that's already submitted returns it
-- unchanged, so a retry is safe.
create function public.submit_evidence(p_submission_id uuid)
returns public.evidence_submissions
language plpgsql
security definer
set search_path = ''
as $$
declare
  submission public.evidence_submissions;
  criterion public.criteria;
  missing uuid[];
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'farm') then
    raise exception 'Farm account required' using errcode = '42501';
  end if;

  select s.* into submission
  from public.evidence_submissions s
  join public.farms f on f.id = s.farm_id
  where s.id = p_submission_id and f.profile_id = auth.uid()
  for update of s;
  if not found then
    raise exception 'Submission not found' using errcode = '42501';
  end if;
  if submission.status = 'submitted' then
    return submission;
  end if;
  if submission.status not in ('draft', 'needs_clarification') then
    raise exception 'This submission can''t be submitted now' using errcode = '55000';
  end if;

  select * into criterion from public.criteria where id = submission.criteria_id;
  if not criterion.active then
    raise exception 'This criterion isn''t accepting submissions' using errcode = '55000';
  end if;

  select array_agg(f.id order by f.position) into missing
  from public.evidence_fields f
  left join public.evidence_submission_fields a
    on a.evidence_submission_id = submission.id and a.evidence_field_id = f.id
  where f.criteria_id = submission.criteria_id
    and f.required
    and case f.field_type
      when 'text' then nullif(btrim(a.text_value), '') is null
      when 'date' then a.date_value is null
      else a.path is null or not exists (
        select 1 from storage.objects o
        where o.bucket_id = 'evidence' and starts_with(o.name, a.path)
      )
    end;
  if missing is not null then
    raise exception 'Answer every required field before submitting'
      using errcode = '23514', detail = array_to_string(missing, ',');
  end if;

  update public.evidence_submissions
  set status = 'submitted', submitted_at = now(), criteria_version = criterion.version
  where id = submission.id
  returning * into submission;
  return submission;
end;
$$;

-- A reviewer starts reviewing a submitted submission, which locks it to them.
-- Starting a review the caller already holds returns it; one another reviewer
-- holds fails with CONFLICT (23505). Drafts are reported as not found.
create function public.start_review(p_submission_id uuid)
returns public.review_decisions
language plpgsql
security definer
set search_path = ''
as $$
declare
  submission public.evidence_submissions;
  review public.review_decisions;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'reviewer') then
    raise exception 'Reviewer account required' using errcode = '42501';
  end if;

  select * into submission from public.evidence_submissions where id = p_submission_id for update;
  if not found or submission.status = 'draft' then
    raise exception 'Submission not found' using errcode = '42501';
  end if;

  select * into review from public.review_decisions
  where evidence_submission_id = submission.id and decision = 'in_progress';
  if found then
    if review.reviewer_id = auth.uid() then
      return review;
    end if;
    raise exception 'Another reviewer is already reviewing this submission' using errcode = '23505';
  end if;
  if submission.status <> 'submitted' then
    raise exception 'This submission isn''t waiting for review' using errcode = '55000';
  end if;

  insert into public.review_decisions (evidence_submission_id, reviewer_id)
  values (submission.id, auth.uid())
  returning * into review;
  return review;
end;
$$;

-- Releases the review in progress on a submission, so another reviewer can
-- take it: the reviewer holding it, or an administrator for a stuck review.
-- With nothing in progress there's nothing to release, so a retry is safe.
create function public.release_review(p_submission_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_role public.user_role;
  review public.review_decisions;
begin
  select role into caller_role from public.profiles where id = auth.uid();
  if caller_role is null or caller_role not in ('reviewer', 'admin') then
    raise exception 'Reviewer or administrator account required' using errcode = '42501';
  end if;

  perform 1 from public.evidence_submissions where id = p_submission_id for update;
  select * into review from public.review_decisions
  where evidence_submission_id = p_submission_id and decision = 'in_progress';
  if not found then
    return;
  end if;
  if caller_role = 'reviewer' and review.reviewer_id <> auth.uid() then
    raise exception 'Only the reviewer holding this review can release it' using errcode = '42501';
  end if;

  delete from public.review_decisions where id = review.id;
end;
$$;

-- The reviewer holding a review finishes it: approved, rejected, or
-- requires_clarification, with a reason required for the last two. The
-- decision and the submission's new status are saved together. Repeating a
-- decision the caller already recorded, with the same outcome and reason,
-- returns it; any other change to a finished decision fails (55000).
create function public.record_review_decision(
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

  return review;
end;
$$;

revoke execute on function public.submit_evidence(uuid) from public, anon;
revoke execute on function public.start_review(uuid) from public, anon;
revoke execute on function public.release_review(uuid) from public, anon;
revoke execute on function public.record_review_decision(uuid, public.review_decision_outcome, text)
  from public, anon;
grant execute on function public.submit_evidence(uuid) to authenticated;
grant execute on function public.start_review(uuid) to authenticated;
grant execute on function public.release_review(uuid) to authenticated;
grant execute on function public.record_review_decision(uuid, public.review_decision_outcome, text)
  to authenticated;
