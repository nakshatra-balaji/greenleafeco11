-- GLE-150: privacy-safe farm browsing for signed-in community members
-- (docs/api.md §5.1; badges and discovery plan steps 1.4 and 1.5).

-- Detail links use this value, never the farm's internal primary key.
alter table public.farms
  add column public_id uuid not null default gen_random_uuid() unique;

create index farms_public_browse_idx
  on public.farms (farm_name, public_id)
  where approval_status and listed_status;

-- One deterministic page of approved, listed farms. The cursor is the last
-- visible farm's sort values. A page asks for one extra row only to determine
-- whether another page exists.
create function public.list_public_farms(
  p_search text default null,
  p_product_category public.product_category default null,
  p_badge_type_id uuid default null,
  p_state text default null,
  p_after_name text default null,
  p_after_public_id uuid default null,
  p_limit integer default 20
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_search text := nullif(btrim(p_search), '');
  v_state text := nullif(btrim(p_state), '');
  v_limit integer := coalesce(p_limit, 20);
  result jsonb;
begin
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'community_member'
  ) then
    return jsonb_build_object('farms', '[]'::jsonb, 'next_after', null);
  end if;

  if char_length(v_search) > 100 then
    raise exception 'Search must be 100 characters or fewer' using errcode = '22023';
  end if;
  if char_length(v_state) > 100 then
    raise exception 'State must be 100 characters or fewer' using errcode = '22023';
  end if;
  if v_limit < 1 or v_limit > 50 then
    raise exception 'Page size must be between 1 and 50' using errcode = '22023';
  end if;
  if (p_after_name is null) <> (p_after_public_id is null) then
    raise exception 'The page cursor is incomplete' using errcode = '22023';
  end if;

  with eligible as materialized (
    select f.id, f.public_id, f.farm_name, f.address_city, f.address_state
    from public.farms f
    where f.approval_status
      and f.listed_status
      and (v_search is null or position(lower(v_search) in lower(f.farm_name)) > 0)
      and (v_state is null or lower(f.address_state) = lower(v_state))
      and (
        p_product_category is null
        or exists (
          select 1 from public.products p
          where p.farm_id = f.id and p.category = p_product_category
        )
      )
      and (
        p_badge_type_id is null
        or exists (
          select 1 from public.badges b
          where b.farm_id = f.id
            and b.badge_type_id = p_badge_type_id
            and b.status = 'valid'
            and b.expires_at > now()
        )
      )
      and (
        p_after_name is null
        or (f.farm_name, f.public_id) > (p_after_name, p_after_public_id)
      )
    order by f.farm_name, f.public_id
    limit v_limit + 1
  ), shown as materialized (
    select * from eligible order by farm_name, public_id limit v_limit
  )
  select jsonb_build_object(
    'farms', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'public_id', f.public_id,
          'farm_name', f.farm_name,
          'public_location', jsonb_build_object(
            'city', f.address_city,
            'state', f.address_state
          ),
          'product_categories', coalesce((
            select jsonb_agg(categories.category order by categories.category)
            from (
              select distinct p.category::text as category
              from public.products p
              where p.farm_id = f.id
            ) categories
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
        order by f.farm_name, f.public_id
      )
      from shown f
    ), '[]'::jsonb),
    'next_after', case
      when (select count(*) from eligible) > v_limit then (
        select jsonb_build_object('farm_name', f.farm_name, 'public_id', f.public_id)
        from shown f order by f.farm_name desc, f.public_id desc limit 1
      )
      else null
    end
  ) into result;

  return result;
end;
$$;

revoke execute on function public.list_public_farms(
  text, public.product_category, uuid, text, text, uuid, integer
) from public, anon;
grant execute on function public.list_public_farms(
  text, public.product_category, uuid, text, text, uuid, integer
) to authenticated;

-- One approved, listed farm by its public ID. Its products are public, but
-- internal IDs and private farm fields never enter the result.
create function public.get_public_farm(p_public_id uuid)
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
    'products', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'name', p.name,
          'category', p.category,
          'token_value', p.token_value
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

revoke execute on function public.get_public_farm(uuid) from public, anon;
grant execute on function public.get_public_farm(uuid) to authenticated;
