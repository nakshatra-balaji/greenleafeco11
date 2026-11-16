-- Badge types, badges, and the submissions a badge was issued from
-- (docs/data-model.md, badge_types, badges, and badge_submissions; badges
-- plan step 1.1). A badge is earned for a practice (a badge type) once every
-- active criterion of that type is approved; issuing comes in step 1.2.
-- Nobody writes these tables from the app.

-- For the exclusion constraint on badges: uuid equality in a GiST index.
create extension if not exists btree_gist with schema extensions;

-- Badge types are a table rather than an enum, so administrators can add them
-- later without a migration. Every environment needs these six until then,
-- so they're created here rather than in the seed.
create table public.badge_types (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (btrim(name) <> ''),
  -- Shown on the badge's page.
  description text,
  -- One of the app's practice icons (src/components/practice-icon.tsx).
  icon text not null check (icon in ('soil', 'cover', 'leaf', 'water', 'flower', 'community')),
  -- Order on the Badges tab.
  position integer not null unique,
  -- How long a badge of this type stays valid, and how recent an approval
  -- must be to count toward one.
  duration_months integer not null default 12 check (duration_months > 0),
  -- Inactive types can't be earned and aren't shown to farms.
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger badge_types_set_updated_at
  before update on public.badge_types
  for each row execute function public.set_updated_at();

-- The six practices (project-owner decision, 2026-11-11). The descriptions
-- come from the team's sample badge pages until the client supplies its own.
insert into public.badge_types (id, name, description, icon, position) values
  ('b4d9e000-0000-0000-0000-000000000001', 'Soil Health',
   'Build healthier soil through practices that protect soil structure, support soil life, and improve fertility.', 'soil', 1),
  ('b4d9e000-0000-0000-0000-000000000002', 'Cover Cropping',
   'Show how cover crops protect and enrich your soil.', 'cover', 2),
  ('b4d9e000-0000-0000-0000-000000000003', 'No-Till',
   'Document how you reduce soil disturbance.', 'leaf', 3),
  ('b4d9e000-0000-0000-0000-000000000004', 'Water Care',
   'Describe how you conserve water.', 'water', 4),
  ('b4d9e000-0000-0000-0000-000000000005', 'Biodiversity',
   'Describe habitat you have added for pollinators or wildlife.', 'flower', 5),
  ('b4d9e000-0000-0000-0000-000000000006', 'Community',
   'Document community participation on your farm.', 'community', 6);

-- Each criterion counts toward exactly one badge type. This replaces the
-- empty placeholder enum column.
alter table public.criteria
  add column badge_type_id uuid references public.badge_types (id) on delete restrict;

-- The seeded placeholder criteria, by their seed IDs.
update public.criteria c
set badge_type_id = v.badge_type_id
from (values
  ('5eedc000-0000-0000-0000-000000000001'::uuid, 'b4d9e000-0000-0000-0000-000000000002'::uuid),
  ('5eedc000-0000-0000-0000-000000000002'::uuid, 'b4d9e000-0000-0000-0000-000000000001'::uuid),
  ('5eedc000-0000-0000-0000-000000000003'::uuid, 'b4d9e000-0000-0000-0000-000000000004'::uuid),
  ('5eedc000-0000-0000-0000-000000000004'::uuid, 'b4d9e000-0000-0000-0000-000000000005'::uuid)
) as v (criteria_id, badge_type_id)
where c.id = v.criteria_id;

-- Any other criterion can only be a local test one, since criteria are
-- seeded until administrators can manage them. It goes under Soil Health
-- rather than stopping the migration.
do $$
declare
  unassigned integer;
begin
  update public.criteria
  set badge_type_id = 'b4d9e000-0000-0000-0000-000000000001'
  where badge_type_id is null;
  get diagnostics unassigned = row_count;
  if unassigned > 0 then
    raise notice '% criteria had no badge type and were put under Soil Health', unassigned;
  end if;
end;
$$;

alter table public.criteria alter column badge_type_id set not null;
create index criteria_badge_type_id_idx on public.criteria (badge_type_id);

alter table public.criteria drop column badge_type;
drop type public.badge_type;

-- Expired isn't a status: a valid badge is expired once expires_at passes.
create type public.badge_status as enum ('valid', 'revoked');

create table public.badges (
  id uuid primary key default gen_random_uuid(),
  -- The only badge ID shown outside the database.
  public_id uuid not null unique default gen_random_uuid(),
  -- Deleting a farm deletes its badges (decided 2026-11-11).
  farm_id uuid not null references public.farms (id) on delete cascade,
  badge_type_id uuid not null references public.badge_types (id) on delete restrict,
  -- Changes only through revocation.
  status public.badge_status not null default 'valid',
  granted_at timestamptz not null default now(),
  -- granted_at plus the type's duration, set when issued; moved when the
  -- badge is renewed before it expires.
  expires_at timestamptz not null,
  revoked_at timestamptz,
  -- The administrator's reason. Never shown publicly.
  revoked_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expires_at > granted_at),
  check (
    (status = 'revoked') = (revoked_at is not null and revoked_reason is not null and btrim(revoked_reason) <> '')
    and (status = 'valid') = (revoked_at is null and revoked_reason is null)
  ),
  -- At most one valid badge per farm and badge type at a time.
  constraint badges_one_valid_per_type
    exclude using gist (
      farm_id with =,
      badge_type_id with =,
      tstzrange(granted_at, expires_at) with &&
    ) where (status = 'valid')
);

create index badges_farm_id_idx on public.badges (farm_id);
create index badges_badge_type_id_idx on public.badges (badge_type_id);

create trigger badges_set_updated_at
  before update on public.badges
  for each row execute function public.set_updated_at();

-- The approved submissions a badge was issued or last renewed from: one per
-- criterion of its type. Verification lists their criteria.
create table public.badge_submissions (
  badge_id uuid not null references public.badges (id) on delete cascade,
  evidence_submission_id uuid not null references public.evidence_submissions (id) on delete cascade,
  primary key (badge_id, evidence_submission_id)
);

create index badge_submissions_evidence_submission_id_idx
  on public.badge_submissions (evidence_submission_id);

-- Access: signed-in users read active badge types, and administrators read
-- all of them. A farm reads its own badges and their links; administrators
-- read all. Everyone else sees badges only through farm browsing (step 1.5)
-- and verification (step 1.3). No client writes.
alter table public.badge_types enable row level security;
alter table public.badges enable row level security;
alter table public.badge_submissions enable row level security;

create policy "Signed-in users read active badge types, admins read all"
  on public.badge_types for select
  to authenticated
  using (
    active
    or exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role = 'admin'
    )
  );

create policy "Farms read their own badges, admins read all"
  on public.badges for select
  to authenticated
  using (
    farm_id in (select id from public.farms where profile_id = (select auth.uid()))
    or exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role = 'admin'
    )
  );

-- A link is readable exactly when its badge is: the subquery applies the
-- badges policy above.
create policy "Links are readable with their badge"
  on public.badge_submissions for select
  to authenticated
  using (badge_id in (select id from public.badges));

revoke all on public.badge_types, public.badges, public.badge_submissions from anon, authenticated;
grant select on public.badge_types, public.badges, public.badge_submissions to authenticated;
