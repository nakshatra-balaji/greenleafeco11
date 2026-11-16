-- A farm reads its own public ID (GLE-149). Signed-in users read farm columns
-- by name since 20261113190112_approve_farms.sql, which ran before
-- 20261114120000_farm_browsing.sql added public_id, so the column needs its
-- own grant. Row Level Security still limits a farm to its own row.
grant select (public_id) on public.farms to authenticated;
