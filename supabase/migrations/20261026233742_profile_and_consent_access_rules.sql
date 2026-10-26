-- Access rules for profiles and consents (docs/api.md §4 and §8).
-- Users can read only their own rows and change only their own name. The
-- sign-up trigger creates the rows, so clients get no insert or delete
-- policies, and anonymous users match no policy at all.

-- No blank names or consent versions, including later edits to a name.
alter table public.profiles
  add constraint profiles_name_not_blank check (btrim(name) <> '');

alter table public.consents
  add constraint consents_version_not_blank check (btrim(version) <> '');

-- profiles: read your own row, and update it.
create policy "Users can read their own profile"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Column privileges limit those updates to name, so users can't change their role.
revoke update on public.profiles from anon, authenticated;
grant update (name) on public.profiles to authenticated;

-- consents: read your own records. Granting and revoking consent is a later task.
create policy "Users can read their own consents"
  on public.consents for select
  to authenticated
  using (profile_id = (select auth.uid()));
