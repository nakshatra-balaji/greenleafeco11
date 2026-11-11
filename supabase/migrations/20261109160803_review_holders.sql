-- Who holds each review in progress, by name, so reviewers can see "In review
-- by {name}" on the queue (project-owner decision, 2026-11-09; docs/api.md
-- §6.3). Profiles stay readable only by their owner, so this is a function
-- that reads them with its owner's access and returns only the holder's id and
-- name.

-- The holder of the in-progress review on each of the given submissions. The
-- caller passes the submissions it has already listed, such as the queue, so
-- the result is never larger than that list. Anyone other than a reviewer or
-- administrator gets no rows. In-progress reviews exist only on submitted
-- submissions, which reviewers and administrators can already see.
create function public.review_holders(p_submission_ids uuid[])
returns table (
  evidence_submission_id uuid,
  reviewer_id uuid,
  reviewer_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.evidence_submission_id, d.reviewer_id, p.name
  from public.review_decisions d
  join public.profiles p on p.id = d.reviewer_id
  where d.evidence_submission_id = any(p_submission_ids)
    and d.decision = 'in_progress'
    and exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role in ('reviewer', 'admin')
    );
$$;

revoke execute on function public.review_holders(uuid[]) from public, anon;
grant execute on function public.review_holders(uuid[]) to authenticated;
