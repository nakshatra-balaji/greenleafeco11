-- Farm settings edits the farm row directly after setup (docs/api.md §6.1).
-- complete_farm_setup() checks the bio length and the address only when setup
-- finishes, so these constraints keep the same rules for later edits.

alter table public.farms
  -- The bio's limit, as on the Profile step.
  add constraint farms_description_length
    check (char_length(description) <= 2000),
  -- A farm that has finished setup keeps a full address. While setup is in
  -- progress the address may be empty or partial.
  add constraint farms_address_after_setup
    check (
      setup_at is null
      or (
        btrim(coalesce(address_street, '')) <> ''
        and btrim(coalesce(address_city, '')) <> ''
        and btrim(coalesce(address_state, '')) <> ''
        and btrim(coalesce(address_zip, '')) <> ''
      )
    );
