-- Account holder and farm contact represent the same person.
-- Existing contact names take precedence by project-owner decision, 2026-11-08.
update public.profiles p
set name = btrim(f.contact_person)
from public.farms f
where f.profile_id = p.id
  and nullif(btrim(f.contact_person), '') is not null
  and p.name is distinct from btrim(f.contact_person);

update public.farms f set contact_person = p.name
from public.profiles p
where p.id = f.profile_id and f.contact_person is distinct from p.name;

create function public.sync_farm_contact_name()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- Omitted/cleared legacy contact values use the account name.
  if nullif(btrim(new.contact_person), '') is null then
    select name into new.contact_person from public.profiles where id = new.profile_id;
  else
    new.contact_person := btrim(new.contact_person);
  end if;
  update public.profiles set name = new.contact_person
  where id = new.profile_id and name is distinct from new.contact_person;
  return new;
end;
$$;
revoke all on function public.sync_farm_contact_name() from public, anon, authenticated;

create trigger farms_sync_contact_name
before insert or update of contact_person on public.farms
for each row execute function public.sync_farm_contact_name();

create function public.sync_profile_farm_name()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- A farm BEFORE trigger is already writing this value; avoid updating that
  -- same tuple again through the profile trigger.
  if pg_trigger_depth() > 1 then return new; end if;
  update public.farms set contact_person = new.name
  where profile_id = new.id and contact_person is distinct from new.name;
  return new;
end;
$$;
revoke all on function public.sync_profile_farm_name() from public, anon, authenticated;

create trigger profiles_sync_farm_name
after update of name on public.profiles
for each row when (old.name is distinct from new.name)
execute function public.sync_profile_farm_name();
