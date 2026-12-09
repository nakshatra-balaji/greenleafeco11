-- Members redeem a farm's products for its tokens, at once (decided
-- 2026-12-08; docs/api.md §5.1, §6.8, §6.23, and §6.24; remaining work plan
-- §2).
--   * Products gain a public ID, an optional description, an optional
--     quantity, and a sold-out mark.
--   * exchange_tokens_for_product() lets a community member redeem one; the
--     farm doesn't record or approve it.
--   * The farm sees its redemptions and marks each one handed over, in
--     redemption_handovers, since ledger rows never change.
--   * The member's wallet reads a farm's products through
--     farm_wallet_products(), even once the farm has unlisted.
--   * The public farm detail gives each product's public ID, description,
--     and whether it's sold out; never how many are left.

-- Products --------------------------------------------------------------------

-- public_id: what members name a product by; `id` stays internal.
-- description: optional, written by the farm, shown to members.
-- quantity: null for no limit; each redemption lowers it.
-- sold_out: set by the farm by hand. A product is sold out when it's marked
-- or its quantity is zero, so restocking one that ran out makes it available
-- again, while one marked by hand stays sold out until the farm unmarks it.
alter table public.products
  add column public_id uuid not null default gen_random_uuid(),
  add column description text,
  add column quantity integer,
  add column sold_out boolean not null default false,
  add constraint products_public_id_key unique (public_id),
  add constraint products_description_check
    check (description is null or (btrim(description) <> '' and char_length(description) <= 500)),
  add constraint products_quantity_check check (quantity >= 0);

-- The farm writes the new fields as it does the others; public_id is never
-- written. A product that has been redeemed can't be deleted: the ledger's
-- reference to it refuses (23503), and the app suggests marking it sold out.
grant insert (description, quantity, sold_out) on public.products to authenticated;
grant update (description, quantity, sold_out) on public.products to authenticated;

-- Hand-overs ------------------------------------------------------------------

-- One row per redemption the farm has handed over. Written only by
-- mark_redemption_handed_over(), and deleted only with its ledger row, which
-- goes only with its farm or member. There's no undo yet (remaining work
-- plan, Decisions needed first).
create table public.redemption_handovers (
  exchange_id uuid primary key references public.token_transactions (id) on delete cascade,
  handed_over_at timestamptz not null default now()
);

alter table public.redemption_handovers enable row level security;
revoke all on public.redemption_handovers from anon, authenticated;

-- Logged against the redemption it belongs to.
create trigger redemption_handovers_audit
  after insert or update or delete on public.redemption_handovers
  for each row execute function audit.log_change('exchange_id');

-- Redeeming -------------------------------------------------------------------

-- A community member redeems a product for its farm's tokens, at once
-- (api.md §6.8). p_token_value is the price the member was shown: if the
-- farm has changed it since, nothing is spent. Redemptions of one product
-- wait for each other, so two members can't both get the last one, and the
-- balance lock keeps the member's spending at that farm within their
-- balance. A repeated p_request_id returns the first redemption without
-- spending again. The farm may be unlisted, but must be approved.
-- Returns the exchange's ID, its (negative) amount, the member's balance at
-- the farm afterwards, and when.
-- Errors:
--   42501 not a community member
--   22023 a quantity below one; no price or request ID; a request ID already
--         used for something else
--   P0002 no such product, or its farm isn't approved
--   GL003 sold out, or not enough left (how many are left isn't said)
--   GL004 the balance is too low
--   GL005 the price has changed
create function public.exchange_tokens_for_product(
  p_product_public_id uuid,
  p_quantity integer,
  p_token_value integer,
  p_request_id uuid
)
returns table (exchange_id uuid, amount integer, token_balance integer, created_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid := auth.uid();
  v_product public.products;
  v_existing public.token_transactions;
  v_balance integer;
  v_cost integer;
  v_row public.token_transactions;
begin
  if not exists (select 1 from public.profiles where id = v_member and role = 'community_member') then
    raise exception 'Community member account required' using errcode = '42501';
  end if;
  if p_quantity is null or p_quantity < 1 then
    raise exception 'Redeem at least one' using errcode = '22023';
  end if;
  if p_token_value is null or p_request_id is null then
    raise exception 'A price and a request ID are required' using errcode = '22023';
  end if;

  -- Redemptions of one product wait here, one at a time.
  select p.* into v_product
  from public.products p
  join public.farms f on f.id = p.farm_id
  where p.public_id = p_product_public_id and f.approval_status
  for update of p;
  if not found then
    raise exception 'Product not found' using errcode = 'P0002';
  end if;

  -- A retry returns the first redemption. Having waited above, this also
  -- sees one that a request it waited for has just made.
  select * into v_existing from public.token_transactions t where t.request_id = p_request_id;
  if found then
    if v_existing.profile_id is distinct from v_member or v_existing.kind <> 'exchange' then
      raise exception 'That request ID has already been used' using errcode = '22023';
    end if;
    return query
    select v_existing.id, v_existing.amount,
      (select sum(t.amount)::integer from public.token_transactions t
        where t.profile_id = v_member and t.farm_id = v_existing.farm_id),
      v_existing.created_at;
    return;
  end if;

  if v_product.token_value <> p_token_value then
    raise exception 'The price has changed to % %', v_product.token_value,
      case when v_product.token_value = 1 then 'token' else 'tokens' end using errcode = 'GL005';
  end if;
  if v_product.sold_out or coalesce(v_product.quantity < p_quantity, false) then
    raise exception 'Sold out' using errcode = 'GL003';
  end if;

  -- The balance lock: holds the member's balance at this farm until the
  -- transaction ends, so two exchanges (or, later, corrections, which must
  -- take the same lock) can't both spend it. Credits only add, so they don't.
  perform pg_advisory_xact_lock(hashtextextended('green_leaf_balance:' || v_member || ':' || v_product.farm_id, 0));
  select coalesce(sum(t.amount), 0)::integer into v_balance
  from public.token_transactions t
  where t.profile_id = v_member and t.farm_id = v_product.farm_id;
  v_cost := v_product.token_value * p_quantity;
  if v_balance < v_cost then
    raise exception 'You need % more %', v_cost - v_balance,
      case when v_cost - v_balance = 1 then 'token' else 'tokens' end using errcode = 'GL004';
  end if;

  if v_product.quantity is not null then
    update public.products set quantity = quantity - p_quantity where id = v_product.id;
  end if;

  insert into public.token_transactions (kind, profile_id, farm_id, product_id, quantity, request_id, amount)
  values ('exchange', v_member, v_product.farm_id, v_product.id, p_quantity, p_request_id, -v_cost)
  returning * into v_row;

  return query select v_row.id, v_row.amount, v_balance - v_cost, v_row.created_at;
end;
$$;

revoke execute on function public.exchange_tokens_for_product(uuid, integer, integer, uuid) from public, anon;
grant execute on function public.exchange_tokens_for_product(uuid, integer, integer, uuid) to authenticated;

-- A farm's products for the member's wallet there (decided 2026-12-08): for
-- a community member with tokens or history at the farm, while the farm is
-- approved, even if it has since unlisted. sold_out is whether the farm
-- marked it or its quantity is zero; how many are left is never returned.
-- By name. Others get nothing.
create function public.farm_wallet_products(p_farm_public_id uuid)
returns table (
  public_id uuid,
  name text,
  description text,
  category public.product_category,
  token_value integer,
  sold_out boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.public_id, p.name, p.description, p.category, p.token_value,
    p.sold_out or coalesce(p.quantity = 0, false)
  from public.products p
  join public.farms f on f.id = p.farm_id
  where f.public_id = p_farm_public_id
    and f.approval_status
    and exists (select 1 from public.profiles where id = auth.uid() and role = 'community_member')
    and exists (select 1 from public.token_transactions t where t.farm_id = f.id and t.profile_id = auth.uid())
  order by p.name, p.public_id;
$$;

revoke execute on function public.farm_wallet_products(uuid) from public, anon;
grant execute on function public.farm_wallet_products(uuid) to authenticated;

-- The farm's side -------------------------------------------------------------

-- The signed-in farm's redemptions, for handing products over (decided
-- 2026-12-08): each one's member's name, product, quantity, when it was
-- redeemed, and when it was handed over. Never a balance. p_waiting picks
-- those still waiting (true) or those handed over (false). Newest first, a
-- page at a time: pass the last row's created_at and exchange_id for the
-- next. Others get nothing.
-- Errors: 22023 no choice of waiting, a page size outside 1 to 100, or half
-- a cursor.
create function public.farm_redemptions(
  p_waiting boolean,
  p_limit integer default 50,
  p_before_created_at timestamptz default null,
  p_before_id uuid default null
)
returns table (
  exchange_id uuid,
  member_name text,
  product_name text,
  quantity integer,
  created_at timestamptz,
  handed_over_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_waiting is null then
    raise exception 'Choose waiting or handed over' using errcode = '22023';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'The page size must be from 1 to 100' using errcode = '22023';
  end if;
  if (p_before_created_at is null) <> (p_before_id is null) then
    raise exception 'A page cursor needs both created_at and id' using errcode = '22023';
  end if;

  return query
  select t.id, m.name, p.name, t.quantity, t.created_at, h.handed_over_at
  from public.token_transactions t
  join public.farms f on f.id = t.farm_id
  join public.products p on p.id = t.product_id
  join public.profiles m on m.id = t.profile_id
  left join public.redemption_handovers h on h.exchange_id = t.id
  where f.profile_id = auth.uid()
    and t.kind = 'exchange'
    and (h.exchange_id is null) = p_waiting
    and (p_before_id is null or (t.created_at, t.id) < (p_before_created_at, p_before_id))
  order by t.created_at desc, t.id desc
  limit p_limit;
end;
$$;

revoke execute on function public.farm_redemptions(boolean, integer, timestamptz, uuid) from public, anon;
grant execute on function public.farm_redemptions(boolean, integer, timestamptz, uuid) to authenticated;

-- The farm marks one of its redemptions handed over when the member
-- collects it, and gets back when. Repeating it returns the first time.
-- Errors: 42501 not one of the farm's redemptions.
create function public.mark_redemption_handed_over(p_exchange_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_at timestamptz;
begin
  if not exists (
    select 1 from public.token_transactions t
    join public.farms f on f.id = t.farm_id
    where t.id = p_exchange_id and t.kind = 'exchange' and f.profile_id = auth.uid()
  ) then
    raise exception 'Redemption not found' using errcode = '42501';
  end if;

  insert into public.redemption_handovers (exchange_id) values (p_exchange_id)
  on conflict (exchange_id) do nothing;
  select h.handed_over_at into v_at from public.redemption_handovers h where h.exchange_id = p_exchange_id;
  return v_at;
end;
$$;

revoke execute on function public.mark_redemption_handed_over(uuid) from public, anon;
grant execute on function public.mark_redemption_handed_over(uuid) to authenticated;

-- The member's side -----------------------------------------------------------

-- The member's history now says when the farm handed over each redemption
-- (null while it waits). Otherwise unchanged from
-- 20261116235000_token_ledger.sql; the return type changes, so it's dropped
-- and created again.
drop function public.my_token_history(integer, timestamptz, uuid);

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
  quantity integer,
  handed_over_at timestamptz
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
  select t.id, t.kind, t.amount, t.created_at, f.public_id, f.farm_name, o.title, p.name, t.quantity,
    h.handed_over_at
  from public.token_transactions t
  join public.farms f on f.id = t.farm_id
  left join public.volunteer_signups s on s.id = t.volunteer_signup_id
  left join public.volunteer_opportunities o on o.id = s.volunteer_opportunity_id
  left join public.products p on p.id = t.product_id
  left join public.redemption_handovers h on h.exchange_id = t.id
  where t.profile_id = auth.uid()
    and (p_before_id is null or (t.created_at, t.id) < (p_before_created_at, p_before_id))
  order by t.created_at desc, t.id desc
  limit p_limit;
end;
$$;

revoke execute on function public.my_token_history(integer, timestamptz, uuid) from public, anon;
grant execute on function public.my_token_history(integer, timestamptz, uuid) to authenticated;

-- Farm browsing ---------------------------------------------------------------

-- One farm's page now gives each product's public ID, description, and
-- whether it's sold out (decided 2026-12-08), never how many are left.
-- Otherwise unchanged from 20261203100000_farm_locations.sql.
create or replace function public.get_public_farm(p_public_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'public_id', f.public_id,
    'farm_name', f.farm_name,
    'description', f.description,
    'public_location', jsonb_build_object(
      'city', f.address_city,
      'state', f.address_state
    ),
    'location', case when f.latitude is null then null else jsonb_build_object(
      'latitude', case when f.show_exact_location then f.latitude else round(f.latitude, 2) end,
      'longitude', case when f.show_exact_location then f.longitude else round(f.longitude, 2) end,
      'exact', f.show_exact_location
    ) end,
    'products', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'public_id', p.public_id,
          'name', p.name,
          'category', p.category,
          'token_value', p.token_value,
          'description', p.description,
          'sold_out', p.sold_out or coalesce(p.quantity = 0, false)
        )
        order by p.name, p.category, p.id
      )
      from public.products p
      where p.farm_id = f.id
    ), '[]'::jsonb),
    'badges', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'public_id', b.public_id,
          'badge_type', t.name,
          'granted_at', b.granted_at,
          'expires_at', b.expires_at
        )
        order by t.position, t.name, b.public_id
      )
      from public.badges b
      join public.badge_types t on t.id = b.badge_type_id
      where b.farm_id = f.id
        and b.status = 'valid'
        and b.expires_at > now()
    ), '[]'::jsonb)
  )
  from public.farms f
  where f.public_id = p_public_id
    and f.approval_status
    and f.listed_status
    and exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'community_member'
    );
$$;

-- The audit log ----------------------------------------------------------------

-- Reading the log as events counts a hand-over as part of its redemption's
-- token event, since it's logged against the exchange. Otherwise unchanged
-- from 20261117170000_badge_reviewers_and_status_history.sql.
create or replace function public.admin_audit_events(
  p_types text[] default null,
  p_search text default null,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_limit integer default 20,
  p_before_at timestamptz default null,
  p_before_id uuid default null,
  p_event_id uuid default null
)
returns table (
  event_id uuid,
  event_type text,
  occurred_at timestamptz,
  actor_id uuid,
  actor_name text,
  actor_role public.user_role,
  subject_kind text,
  subject_id uuid,
  subject_name text,
  farm_id uuid,
  farm_name text,
  member_id uuid,
  member_name text,
  changes jsonb,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  search_text text := nullif(lower(btrim(p_search)), '');
  event_transaction xid8;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') then
    raise exception 'Administrator account required' using errcode = '42501';
  end if;
  if p_types is not null and not p_types <@ array[
    'accounts', 'invitations', 'farms', 'products', 'criteria', 'evidence', 'reviews', 'badges',
    'volunteering', 'tokens'
  ] then
    raise exception 'Unknown event type' using errcode = '22023';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 101 then
    raise exception 'The limit must be between 1 and 101' using errcode = '22023';
  end if;
  if length(search_text) > 100 then
    raise exception 'Search for at most 100 characters' using errcode = '22023';
  end if;
  if p_from is not null and p_to is not null and p_from >= p_to then
    raise exception 'The date range must end after it starts' using errcode = '22023';
  end if;
  if (p_before_at is null) <> (p_before_id is null) then
    raise exception 'A cursor needs both its time and its ID' using errcode = '22023';
  end if;

  if p_event_id is not null then
    select l.transaction_id into event_transaction from audit.audit_log l where l.id = p_event_id;
    if not found then
      return;
    end if;
  end if;

  return query
  with logged as (
    select l.id, l.profile_id, l.table_name, l.action, l.old_data, l.new_data, l.transaction_id, l.changed_at,
      case l.table_name
        when 'profiles' then 'profile'
        when 'consents' then 'profile'
        when 'invitations' then 'invitation'
        when 'farms' then 'farm'
        when 'products' then 'product'
        when 'criteria' then 'criterion'
        when 'evidence_fields' then 'criterion'
        when 'badge_types' then 'badge_type'
        when 'evidence_submissions' then 'submission'
        when 'evidence_submission_fields' then 'submission'
        when 'review_decisions' then 'submission'
        when 'badges' then 'badge'
        when 'badge_submissions' then 'badge'
        when 'badge_status_changes' then 'badge'
        when 'volunteer_opportunities' then 'opportunity'
        when 'volunteer_opportunity_terms' then 'opportunity'
        when 'volunteer_signups' then 'signup'
        when 'token_transactions' then 'token'
        when 'redemption_handovers' then 'token'
      end as kind,
      -- Answers are logged against their submission and a badge's links
      -- against their badge already.
      case l.table_name
        when 'consents' then (coalesce(l.new_data, l.old_data) ->> 'profile_id')::uuid
        when 'evidence_fields' then (coalesce(l.new_data, l.old_data) ->> 'criteria_id')::uuid
        when 'review_decisions' then (coalesce(l.new_data, l.old_data) ->> 'evidence_submission_id')::uuid
        else l.record_id
      end as subject
    from audit.audit_log l
    where (event_transaction is null or l.transaction_id = event_transaction)
      and (p_from is null or l.changed_at >= p_from)
      and (p_to is null or l.changed_at < p_to)
  ),
  grouped as (
    select
      (array_agg(g.id order by g.changed_at, g.id))[1] as e_id,
      min(g.changed_at) as e_at,
      g.profile_id as e_actor,
      g.kind as e_kind,
      g.subject as e_subject,
      bool_or(g.table_name = 'review_decisions') as e_reviewed,
      jsonb_agg(jsonb_build_object(
        'table', g.table_name,
        'action', g.action,
        'label', case g.table_name
          when 'evidence_fields' then coalesce(g.new_data, g.old_data) ->> 'label'
          when 'evidence_submission_fields' then audit.row_data('evidence_fields',
            (coalesce(g.new_data, g.old_data) ->> 'evidence_field_id')::uuid) ->> 'label'
          when 'badge_submissions' then audit.row_data('criteria', (audit.row_data('evidence_submissions',
            (coalesce(g.new_data, g.old_data) ->> 'evidence_submission_id')::uuid) ->> 'criteria_id')::uuid) ->> 'name'
        end,
        'fields', audit.changed_fields(g.table_name, g.old_data, g.new_data)
      ) order by g.changed_at, g.id) as e_changes
    from logged g
    group by g.transaction_id, g.profile_id, g.kind, g.subject
  ),
  described as (
    select e.*,
      case e.e_kind
        when 'profile' then 'accounts'
        when 'invitation' then 'invitations'
        when 'farm' then 'farms'
        when 'product' then 'products'
        when 'criterion' then 'criteria'
        when 'badge_type' then 'criteria'
        when 'submission' then case when e.e_reviewed then 'reviews' else 'evidence' end
        when 'badge' then 'badges'
        when 'opportunity' then 'volunteering'
        when 'signup' then 'volunteering'
        else 'tokens'
      end as e_type,
      audit.row_data(case e.e_kind
        when 'profile' then 'profiles'
        when 'invitation' then 'invitations'
        when 'farm' then 'farms'
        when 'product' then 'products'
        when 'criterion' then 'criteria'
        when 'badge_type' then 'badge_types'
        when 'submission' then 'evidence_submissions'
        when 'badge' then 'badges'
        when 'opportunity' then 'volunteer_opportunities'
        when 'signup' then 'volunteer_signups'
        else 'token_transactions'
      end, e.e_subject) as e_row
    from grouped e
  ),
  labeled as (
    select d.e_id, d.e_at, d.e_actor, d.e_kind, d.e_subject, d.e_type, d.e_changes,
      actor_profile.name as a_name,
      actor_profile.role as a_role,
      case d.e_kind
        when 'profile' then subject_profile.name
        when 'invitation' then d.e_row ->> 'name'
        when 'farm' then d.e_row ->> 'farm_name'
        when 'product' then d.e_row ->> 'name'
        when 'criterion' then d.e_row ->> 'name'
        when 'badge_type' then d.e_row ->> 'name'
        when 'submission' then audit.row_data('criteria', (d.e_row ->> 'criteria_id')::uuid) ->> 'name'
        when 'badge' then audit.row_data('badge_types', (d.e_row ->> 'badge_type_id')::uuid) ->> 'name'
        when 'opportunity' then d.e_row ->> 'title'
        else coalesce(o.opportunity ->> 'title',
          audit.row_data('products', (d.e_row ->> 'product_id')::uuid) ->> 'name')
      end as s_name,
      fr.farm_ref as f_id,
      audit.row_data('farms', fr.farm_ref) ->> 'farm_name' as f_name,
      mr.member_ref as m_id,
      member_profile.name as m_name
    from described d
    left join public.profiles actor_profile on actor_profile.id = d.e_actor
    left join public.profiles subject_profile on d.e_kind = 'profile' and subject_profile.id = d.e_subject
    cross join lateral (
      select case d.e_kind
        when 'signup' then audit.row_data('volunteer_opportunities', (d.e_row ->> 'volunteer_opportunity_id')::uuid)
        when 'token' then audit.row_data('volunteer_opportunities', (audit.row_data('volunteer_signups',
          (d.e_row ->> 'volunteer_signup_id')::uuid) ->> 'volunteer_opportunity_id')::uuid)
      end as opportunity
    ) o
    cross join lateral (
      select case d.e_kind
        when 'farm' then d.e_subject
        when 'profile' then (select f.id from public.farms f where f.profile_id = d.e_subject)
        when 'signup' then (o.opportunity ->> 'farm_id')::uuid
        else (d.e_row ->> 'farm_id')::uuid
      end as farm_ref
    ) fr
    cross join lateral (
      select case when d.e_kind in ('signup', 'token') then (d.e_row ->> 'profile_id')::uuid end as member_ref
    ) mr
    left join public.profiles member_profile on member_profile.id = mr.member_ref
  ),
  matching as (
    select m.* from labeled m
    where (p_event_id is null or m.e_id = p_event_id)
      and (p_types is null or cardinality(p_types) = 0 or m.e_type = any (p_types))
      and (search_text is null
        or position(search_text in lower(concat_ws(' ', m.a_name, m.s_name, m.f_name, m.m_name))) > 0)
  )
  select m.e_id, m.e_type, m.e_at, m.e_actor, m.a_name, m.a_role, m.e_kind, m.e_subject, m.s_name,
    m.f_id, m.f_name, m.m_id, m.m_name, m.e_changes,
    (select count(*) from matching)
  from matching m
  where p_before_at is null or (m.e_at, m.e_id) < (p_before_at, p_before_id)
  order by m.e_at desc, m.e_id desc
  limit p_limit;
end;
$$;
