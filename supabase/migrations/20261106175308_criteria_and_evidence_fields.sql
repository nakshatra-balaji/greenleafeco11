-- Criteria and their evidence fields (docs/data-model.md, criteria and
-- evidence_fields). A criterion is what a farm submits evidence for; its fields
-- are the answers the farm gives. Criteria are seeded until administrators can
-- manage them in the app, so nobody writes these tables from the app yet.

-- Placeholder: the badge types aren't defined yet (data-model.md), so the enum
-- starts empty and criteria.badge_type stays null. Values are added with
-- `alter type ... add value` once the client and team agree on them.
create type public.badge_type as enum ();

-- The kind of answer a field takes: up to 5 JPEG images, up to 5 PDFs, a
-- date, or text.
create type public.evidence_field_type as enum ('image', 'file', 'date', 'text');

create table public.criteria (
  id uuid primary key default gen_random_uuid(),
  badge_type public.badge_type,
  name text not null check (btrim(name) <> ''),
  -- Shown to farms when they submit evidence.
  description text,
  -- What reviewers read when deciding.
  rubric text,
  -- Only active criteria accept new submissions.
  active boolean not null default true,
  -- Recorded on each submission when it's submitted.
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger criteria_set_updated_at
  before update on public.criteria
  for each row execute function public.set_updated_at();

create table public.evidence_fields (
  id uuid primary key default gen_random_uuid(),
  -- Restrict: a criterion with fields is retired (active = false), not deleted.
  criteria_id uuid not null references public.criteria (id) on delete restrict,
  label text not null check (btrim(label) <> ''),
  field_type public.evidence_field_type not null,
  required boolean not null default true,
  -- Display order within the criterion.
  position integer not null check (position >= 0),
  help_text text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Also serves as the index on criteria_id.
  unique (criteria_id, position)
);

create trigger evidence_fields_set_updated_at
  before update on public.evidence_fields
  for each row execute function public.set_updated_at();

-- Access: farms, reviewers, and administrators read active criteria; only
-- administrators also read inactive ones. Community members and anonymous
-- users get nothing yet (a public criteria listing would be a separate
-- projection, api.md §4). No client writes.
alter table public.criteria enable row level security;
alter table public.evidence_fields enable row level security;

create policy "Farms, reviewers, and admins can read active criteria"
  on public.criteria for select
  to authenticated
  using (
    (
      active
      and exists (
        select 1 from public.profiles
        where id = (select auth.uid()) and role in ('farm', 'reviewer', 'admin')
      )
    )
    or exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role = 'admin'
    )
  );

-- A field is readable exactly when its criterion is: the subquery applies the
-- criteria policy above.
create policy "Fields are readable with their criterion"
  on public.evidence_fields for select
  to authenticated
  using (criteria_id in (select id from public.criteria));

revoke all on public.criteria, public.evidence_fields from anon, authenticated;
grant select on public.criteria, public.evidence_fields to authenticated;
