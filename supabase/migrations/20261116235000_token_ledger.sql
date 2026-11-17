-- The token ledger and confirming volunteer completion (admin and
-- volunteering plan entry 6.1; docs/data-model.md token_transactions; api.md
-- §6.6; decisions 2026-11-15 and 2026-11-16).
--
-- The whole table is created here, as the data model has it. Only credits
-- are written for now: exchanges and corrections come later (plan, Later
-- volunteering work and Later admin work).

create type public.token_transaction_kind as enum ('credit', 'exchange', 'correction');

-- Tokens are per farm: farm_id records whose tokens a row moves.
--
-- Deleting a farm deletes its ledger rows, and deleting a member deletes
-- theirs (project owner, 2026-11-16): a farm's tokens can be spent nowhere
-- else, so they mean nothing once it's gone. This is the one exception to the
-- append-only rule. product_id and corrects_transaction_id use the default
-- (no action), which is checked at the end of the statement, so a farm's
-- deletion can remove its products and the rows naming them together.
create table public.token_transactions (
  id uuid primary key default gen_random_uuid(),
  kind public.token_transaction_kind not null,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  farm_id uuid not null references public.farms (id) on delete cascade,
  volunteer_signup_id uuid references public.volunteer_signups (id) on delete cascade,
  product_id uuid references public.products (id),
  quantity integer check (quantity > 0),
  corrects_transaction_id uuid references public.token_transactions (id),
  request_id uuid,
  amount integer not null,
  created_at timestamptz not null default now(),
  constraint token_transactions_one_credit_per_signup unique (volunteer_signup_id),
  constraint token_transactions_request_id_unique unique (request_id),
  constraint token_transactions_kind_columns check (
    (kind = 'credit' and volunteer_signup_id is not null and amount >= 0
      and product_id is null and quantity is null and corrects_transaction_id is null and request_id is null)
    or (kind = 'exchange' and product_id is not null and request_id is not null and quantity is not null and amount < 0
      and volunteer_signup_id is null and corrects_transaction_id is null)
    or (kind = 'correction' and corrects_transaction_id is not null and request_id is not null and amount <> 0
      and volunteer_signup_id is null and product_id is null and quantity is null)
  )
);

create index token_transactions_profile_farm_idx on public.token_transactions (profile_id, farm_id);
create index token_transactions_farm_id_idx on public.token_transactions (farm_id);
create index token_transactions_product_id_idx on public.token_transactions (product_id);
create index token_transactions_corrects_idx on public.token_transactions (corrects_transaction_id);

-- Each row's member, farm, and amount come from the records behind it, never
-- the request (data model), whichever way the row is written:
--   credit: the signup's member and its opportunity's farm, for the
--           opportunity's token amount;
--   exchange: the product's farm, for the product's token value times the
--           quantity;
--   correction: the corrected row's member and farm.
-- Errors: 23514 a row that doesn't match its records.
create function public.check_token_transaction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  expected_profile uuid;
  expected_farm uuid;
  expected_amount integer;
begin
  if new.kind = 'credit' then
    select s.profile_id, o.farm_id, o.token_amt into expected_profile, expected_farm, expected_amount
    from public.volunteer_signups s
    join public.volunteer_opportunities o on o.id = s.volunteer_opportunity_id
    where s.id = new.volunteer_signup_id;
  elsif new.kind = 'exchange' then
    select p.farm_id, -(p.token_value * new.quantity) into expected_farm, expected_amount
    from public.products p where p.id = new.product_id;
    expected_profile := new.profile_id;
  else
    select t.profile_id, t.farm_id into expected_profile, expected_farm
    from public.token_transactions t where t.id = new.corrects_transaction_id;
    expected_amount := new.amount;
  end if;

  if expected_farm is null
    or new.profile_id is distinct from expected_profile
    or new.farm_id is distinct from expected_farm
    or new.amount is distinct from expected_amount then
    raise exception 'A ledger row must match the records behind it' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.check_token_transaction() from public, anon, authenticated;

create trigger token_transactions_check
  before insert on public.token_transactions
  for each row execute function public.check_token_transaction();

-- Append-only: rows are never updated, and deleted only with their farm or
-- member. Errors: 55000.
create function public.keep_token_transactions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    raise exception 'Ledger rows are never changed; add a correction instead' using errcode = '55000';
  end if;
  -- During a farm's or member's deletion, that row is already gone.
  if exists (select 1 from public.farms where id = old.farm_id)
    and exists (select 1 from public.profiles where id = old.profile_id) then
    raise exception 'Ledger rows are never deleted, except with their farm or member' using errcode = '55000';
  end if;
  return old;
end;
$$;

revoke all on function public.keep_token_transactions() from public, anon, authenticated;

create trigger token_transactions_append_only
  before update or delete on public.token_transactions
  for each row execute function public.keep_token_transactions();

-- Members read their own rows; farms read none (api.md §6.8). Administrators
-- get access with the later admin work. Rows are written only by functions.
alter table public.token_transactions enable row level security;

create policy "Members read their own ledger rows"
  on public.token_transactions for select
  to authenticated
  using (profile_id = (select auth.uid()));

revoke all on public.token_transactions from anon, authenticated;
grant select on public.token_transactions to authenticated;

-- Each member's balance at each farm, from the ledger. security_invoker makes
-- the view read the ledger as the caller, so its policy applies and a member
-- sees only their own balances.
create view public.profile_token_balances
with (security_invoker = true)
as
select profile_id, farm_id, sum(amount)::integer as token_balance
from public.token_transactions
group by profile_id, farm_id;

revoke all on public.profile_token_balances from anon, authenticated;
grant select on public.profile_token_balances to authenticated;

-- The farm's incomplete reason: required, at most 500 characters, and only on
-- an incomplete signup (decided 2026-11-15).
alter table public.volunteer_signups
  add constraint volunteer_signups_reason_incomplete check (
    (status = 'incomplete') = (reason_incomplete is not null)
    and char_length(reason_incomplete) <= 500
  );

-- The owning farm marks an active signup complete or incomplete, from the
-- opportunity's start onward, with no deadline. Complete is final, and
-- credits the opportunity's token amount in the farm's tokens in the same
-- transaction, even when that's zero. Incomplete needs a reason, shown to the
-- volunteer, and can later be changed to complete, which credits once, but to
-- nothing else. Repeating a request returns the signup unchanged; a
-- different reason for an incomplete signup is refused. Errors:
--   22023 an outcome other than complete or incomplete; a missing or long reason
--   42501 not the owning farm, or no such signup
--   55000 not started yet; withdrawn; already complete; already incomplete
create function public.verify_volunteer_completion(
  p_signup_id uuid,
  p_outcome public.volunteer_signup_status,
  p_reason text default null
)
returns public.volunteer_signups
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(p_reason), '');
  signup public.volunteer_signups;
  opportunity public.volunteer_opportunities;
begin
  if p_outcome is null or p_outcome not in ('complete', 'incomplete') then
    raise exception 'Choose complete or incomplete' using errcode = '22023';
  end if;
  if p_outcome = 'incomplete' and v_reason is null then
    raise exception 'Give a reason; the volunteer will see it' using errcode = '22023';
  end if;
  if char_length(v_reason) > 500 then
    raise exception 'The reason must be 500 characters or fewer' using errcode = '22023';
  end if;

  -- Two requests for the same signup wait here, so it's credited once.
  select * into signup from public.volunteer_signups where id = p_signup_id for update;
  if not found then
    raise exception 'Signup not found' using errcode = '42501';
  end if;
  select * into opportunity from public.volunteer_opportunities where id = signup.volunteer_opportunity_id;
  if not exists (select 1 from public.farms where id = opportunity.farm_id and profile_id = auth.uid()) then
    raise exception 'Signup not found' using errcode = '42501';
  end if;

  if signup.status = 'complete' then
    if p_outcome = 'complete' then
      return signup;
    end if;
    raise exception 'This volunteer is already marked complete, and that''s final' using errcode = '55000';
  end if;
  if signup.status = 'incomplete' and p_outcome = 'incomplete' then
    if signup.reason_incomplete = v_reason then
      return signup;
    end if;
    raise exception 'This volunteer is already marked incomplete; it can only be changed to complete' using errcode = '55000';
  end if;
  if signup.status = 'cancelled' then
    raise exception 'This volunteer withdrew, so they can''t be marked' using errcode = '55000';
  end if;
  if opportunity.start_at > now() then
    raise exception 'The opportunity hasn''t started yet, so volunteers can''t be marked' using errcode = '55000';
  end if;

  if p_outcome = 'incomplete' then
    update public.volunteer_signups
    set status = 'incomplete', reason_incomplete = v_reason
    where id = signup.id
    returning * into signup;
    return signup;
  end if;

  update public.volunteer_signups
  set status = 'complete', reason_incomplete = null
  where id = signup.id
  returning * into signup;

  -- The unique signup is the backstop against a second credit.
  insert into public.token_transactions (kind, profile_id, farm_id, volunteer_signup_id, amount)
  values ('credit', signup.profile_id, opportunity.farm_id, signup.id, opportunity.token_amt)
  on conflict (volunteer_signup_id) do nothing;

  return signup;
end;
$$;

revoke execute on function public.verify_volunteer_completion(uuid, public.volunteer_signup_status, text) from public, anon;
grant execute on function public.verify_volunteer_completion(uuid, public.volunteer_signup_status, text) to authenticated;

-- The member's balance at each farm they have tokens or history with, for
-- the Wallet's cards, with the farm's public details. A farm that has since
-- unlisted still appears (decided 2026-11-15). By farm name. Not paged: one
-- row per farm the member has history with. Others get nothing.
create function public.my_token_balances()
returns table (
  farm_public_id uuid,
  farm_name text,
  farm_city text,
  farm_state text,
  token_balance integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select f.public_id, f.farm_name, f.address_city, f.address_state, sum(t.amount)::integer
  from public.token_transactions t
  join public.farms f on f.id = t.farm_id
  where t.profile_id = auth.uid()
  group by f.id, f.public_id, f.farm_name, f.address_city, f.address_state
  order by f.farm_name, f.public_id;
$$;

revoke execute on function public.my_token_balances() from public, anon;
grant execute on function public.my_token_balances() to authenticated;

-- The member's own ledger, newest first, a page at a time, for the Wallet's
-- history: each row's farm, and for a credit, its opportunity; for an
-- exchange, its product and quantity. Pass the last row's created_at and id
-- for the next page. Others get nothing.
-- Errors: 22023 a page size outside 1 to 100, or half a cursor.
create function public.my_token_history(
  p_limit integer default 50,
  p_before_created_at timestamptz default null,
  p_before_id uuid default null
)
returns table (
  id uuid,
  kind public.token_transaction_kind,
  amount integer,
  created_at timestamptz,
  farm_public_id uuid,
  farm_name text,
  opportunity_title text,
  product_name text,
  quantity integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'The page size must be from 1 to 100' using errcode = '22023';
  end if;
  if (p_before_created_at is null) <> (p_before_id is null) then
    raise exception 'A page cursor needs both created_at and id' using errcode = '22023';
  end if;

  return query
  select t.id, t.kind, t.amount, t.created_at, f.public_id, f.farm_name, o.title, p.name, t.quantity
  from public.token_transactions t
  join public.farms f on f.id = t.farm_id
  left join public.volunteer_signups s on s.id = t.volunteer_signup_id
  left join public.volunteer_opportunities o on o.id = s.volunteer_opportunity_id
  left join public.products p on p.id = t.product_id
  where t.profile_id = auth.uid()
    and (p_before_id is null or (t.created_at, t.id) < (p_before_created_at, p_before_id))
  order by t.created_at desc, t.id desc
  limit p_limit;
end;
$$;

revoke execute on function public.my_token_history(integer, timestamptz, uuid) from public, anon;
grant execute on function public.my_token_history(integer, timestamptz, uuid) to authenticated;

-- My volunteering now shows the tokens earned for a completed signup, from
-- its credit. Otherwise unchanged from 20261116220000_volunteer_signups.sql;
-- the return type changes, so it's dropped and created again.
drop function public.my_volunteer_signups(integer, timestamptz, uuid);

create function public.my_volunteer_signups(
  p_limit integer default 50,
  p_before_start_at timestamptz default null,
  p_before_id uuid default null
)
returns table (
  id uuid,
  status public.volunteer_signup_status,
  signed_up_at timestamptz,
  reason_incomplete text,
  opportunity_id uuid,
  title text,
  start_at timestamptz,
  end_at timestamptz,
  opportunity_status public.volunteer_opportunity_status,
  token_amt integer,
  farm_name text,
  farm_city text,
  farm_state text,
  farm_time_zone text,
  tokens_earned integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'The page size must be from 1 to 100' using errcode = '22023';
  end if;
  if (p_before_start_at is null) <> (p_before_id is null) then
    raise exception 'A page cursor needs both start_at and id' using errcode = '22023';
  end if;

  return query
  select s.id, s.status, s.signed_up_at, s.reason_incomplete,
    o.id, o.title, o.start_at, o.end_at, o.status, o.token_amt,
    f.farm_name, f.address_city, f.address_state, f.time_zone,
    (select t.amount from public.token_transactions t where t.volunteer_signup_id = s.id)
  from public.volunteer_signups s
  join public.volunteer_opportunities o on o.id = s.volunteer_opportunity_id
  join public.farms f on f.id = o.farm_id
  where s.profile_id = auth.uid()
    and s.status <> 'cancelled'
    and (p_before_id is null or (o.start_at, s.id) < (p_before_start_at, p_before_id))
  order by o.start_at desc, s.id desc
  limit p_limit;
end;
$$;

revoke execute on function public.my_volunteer_signups(integer, timestamptz, uuid) from public, anon;
grant execute on function public.my_volunteer_signups(integer, timestamptz, uuid) to authenticated;
