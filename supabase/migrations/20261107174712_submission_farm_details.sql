-- What reviewers and administrators see of the farm behind a submission: its
-- name, city, and state, and nothing else from farms (team decisions,
-- 2026-11-04; docs/security.md). They can't read farms directly, so this is
-- a function that reads them with its owner's access and returns only those
-- columns.

-- The farm details for each of the given submissions that the caller can
-- review: anything past a draft. The caller passes the submissions it has
-- already listed, such as a page of the review queue, so the result is never
-- larger than that list. Anyone other than a reviewer or administrator gets no
-- rows.
create function public.submission_farm_details(p_submission_ids uuid[])
returns table (
  evidence_submission_id uuid,
  farm_name text,
  address_city text,
  address_state text
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, f.farm_name, f.address_city, f.address_state
  from public.evidence_submissions s
  join public.farms f on f.id = s.farm_id
  where s.id = any(p_submission_ids)
    and s.status <> 'draft'
    and exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role in ('reviewer', 'admin')
    );
$$;

revoke execute on function public.submission_farm_details(uuid[]) from public, anon;
grant execute on function public.submission_farm_details(uuid[]) to authenticated;
