-- GLE-155: approval gates and the farm's opt-in listing (API §6.2, §5.1).
-- Lock the farm for each protected transition so approval changes serialize.
create function public.enforce_farm_approval()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  approved boolean;
begin
  if tg_op = 'UPDATE' then
    if new.status <> 'submitted' or old.status = 'submitted' then
      return new;
    end if;
  end if;
  select approval_status into approved from public.farms
    where id = new.farm_id for share;
  if approved is distinct from true then
    raise exception 'Your farm must be approved before starting or submitting evidence'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_farm_approval() from public, anon, authenticated;
create trigger evidence_submissions_require_approval
  before insert or update of status on public.evidence_submissions
  for each row execute function public.enforce_farm_approval();

create function public.enforce_farm_listing()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.approval_status and not new.approval_status then
    new.listed_status := false;
  end if;
  if new.listed_status and not new.approval_status then
    raise exception 'Your farm must be approved before listing'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_farm_listing() from public, anon, authenticated;
create trigger farms_check_listing
  before update on public.farms
  for each row execute function public.enforce_farm_listing();
alter table public.farms add constraint farms_listing_requires_approval
  check (not listed_status or approval_status);
grant update (listed_status) on public.farms to authenticated;
