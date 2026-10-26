-- Access rules for farms (docs/api.md §4 and §6.1). A farm user creates their
-- own farm on the Contact step, then reads it and edits its editable fields.
-- listed_status, approval_status, and setup_at stay server-controlled. No
-- client deletes, and anonymous users match no policy. Public farm listings
-- and reviewer and administrator access (docs/security.md) come later.

-- Create: only your own farm, and only if your role is farm. The unique
-- profile_id allows one farm per profile.
create policy "Farm users can create their own farm"
  on public.farms for insert
  to authenticated
  with check (
    profile_id = (select auth.uid())
    and exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role = 'farm'
    )
  );

-- Read and update: your own farm.
create policy "Users can read their own farm"
  on public.farms for select
  to authenticated
  using (profile_id = (select auth.uid()));

create policy "Users can update their own farm"
  on public.farms for update
  to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

-- Column privileges: the Contact step sets the name and contact fields, and
-- later edits reach only the editable fields.
revoke insert, update on public.farms from anon, authenticated;

grant insert (profile_id, farm_name, contact_person, contact_phone, contact_email)
  on public.farms to authenticated;

grant update (
  farm_name, description, contact_person, contact_phone, contact_email,
  address_street, address_city, address_state, address_zip
) on public.farms to authenticated;
