# Implementation Plan: Farm Map and Farms Near Me

**Status:** Written 2026-12-02 on branch `farm-map`, cut from `loose-ends`; both go to `main` together once the map is done. **Progress, 2026-12-04:** steps 1 to 6 are built, and step 7's docs check is done; the by-hand checks on a phone, and three on web, are left. The team is busy with the new UI, so Russ builds the screens too (2026-12-03). It replaces the placeholder map (GLE-198) and finishes the iteration plan's 5A ("browse listed farms in a list and, when supported, on a synchronized map"). The decisions below were made by the project owner on 2026-12-02. Steps 1 to 3 are database and services; steps 4 to 6 are screens.

## Goal

- **A real map** on the Farms tab, on phones and on web, with a pin for every farm the current search and filters show. Tapping a pin opens the farm's page.
- **Farms near me:** a community member can sort the farms by distance and narrow them to those within a distance of where they are.
- **Farms decide how exactly they're shown.** By default the public map shows a farm's approximate location; a farm can choose to show its exact location.

## Where things stand

- Farms give a street, city, state, and ZIP at the Location step, all required once setup finishes ([data model](../data-model.md#farms), `farms_address_after_setup`). The street address is private; browsing shows only the city and state (`public_location` in `list_public_farms()` and `get_public_farm()`, [api.md](../api.md) §5.1).
- No coordinates are stored, and there's no map library or geocoding service ([dependencies.md](../dependencies.md), "Deferred integrations").
- The Farms tab's map is a drawing with five fixed pin positions (`farm-discovery-map.tsx`, GLE-198). `use-farm-discovery.ts` loads every listed farm, and search and filters run on the device (the pilot exception in [api.md](../api.md) §2.3).
- [architecture.md](../architecture.md) counts "exact farm location when not intentionally public" as sensitive, and the audit log hides a farm's phone, email, and street address (`admin_audit_events()`).
- The team runs the app in Expo Go on phones and on web (static output), so the map has to work in both without a development build.

## Decisions (project owner, 2026-12-02)

- **Coordinates are stored on the farm,** not worked out when needed. Each farm is geocoded once, when its address is saved. Looking addresses up on every map load would take seconds per screen, break when the provider is down, and couldn't keep a pin the farm moved itself. (Measured on 2026-12-02: about 0.3 to 0.5 s per address from the Census geocoder, 0.1 to 0.6 s from Nominatim, which also allows only one request a second.)
- **Showing the exact location is the farm's choice, off by default.** Everyone else sees an approximate point: the exact one rounded to two decimal places, about 1 km.
- **The split route for the map:** `react-native-maps` on phones (Apple Maps on iOS, Google Maps on Android, both in Expo Go), and Leaflet on web, in a `.web.tsx` file with the same props.
- **Geocoding** by the US Census Geocoder (free, no key, US addresses only, results free to store), from an Edge Function. When it can't match an address, the farm places its own pin.
- **Farms near me is in scope.**

## Rules

- **Exact coordinates are private,** like the street address: only the farm itself reads them. Administrators get them through no new function, and the audit log hides them.
- **Every public use goes through the public point.** `list_public_farms()` and `get_public_farm()` return the exact point only for a farm that chose to show it, and the rounded one otherwise.
- **Distances use only the public point,** never the exact one. A distance from the exact point, asked for from a few places, would give away where the farm is.
- **A member's own location never leaves the device.** Distances are worked out on the phone, from the public points the list already has. That matches the pilot's on-device search; a server-side "near" query waits until browsing pages on the server.
- **A farm can't write how its point was found.** `location_source` and `location_precision` are set only by the geocoding function and `set_farm_location()`.
- **A changed address clears the point,** so a farm is never shown at its old address. It's geocoded again when saved.
- **A farm without a point** still appears in the list, but not on the map, and the map says how many farms it leaves out. Near me leaves it out of distance sorting, at the end.
- **Units are miles.**

## Steps

| Step | Layer | Needs |
|---|---|---|
| 1. Coordinates on farms, and the public point | Database | |
| 2. Geocoding, the farm's pin, and services | Edge Function and services | 1 |
| 3. The seed's coordinates | Database | 1 |
| 4. The map on the Farms tab | Screens | 2 |
| 5. The pin on the Location step and in Farm settings | Screens | 2 |
| 6. Farms near me | Screens | 4 |
| 7. Docs and final check | | 1 to 6 |

### 1. Coordinates on farms, and the public point · Database · **Done (2026-12-03)**

- **Columns on `farms`:**
  - `latitude` and `longitude`, `numeric`, both null or both set, within range;
  - `location_source`: `geocoded` or `farm`, set exactly when there's a point;
  - `location_precision`: `address` (matched the street address), `zip` (matched only the ZIP code), or `farm` (placed by the farm);
  - `show_exact_location`, `boolean`, `false` by default;
  - `located_at`, when the point was last set (named for both geocoded points and farm pins, in place of the draft's `geocoded_at`);
  - `geocode_attempted_at`, when geocoding last tried the address, so the hourly job tries an unmatched one at most once a day. The farm can't read it.
- **Who writes what:** the farm may change `show_exact_location` directly, as it does its listing. Farm columns are granted by name, so the farm can't write the point's other columns; only `set_farm_location()` and the server do. A trigger clears the point when the street, city, state, or ZIP changes.
- **`set_farm_location(p_latitude, p_longitude)`:** the signed-in farm places or moves its own pin. Sets `location_source` and `location_precision` to `farm`. Refuses anyone but a farm, and a point outside the United States. (Open question: also limit how far the pin can move from the geocoded point.)
- **The public point:** `list_public_farms()` and `get_public_farm()` add `location: { latitude, longitude, exact }`, or null when the farm has no point. `exact` is true only when the farm chose to show it; otherwise both values are rounded to two decimal places. No other column of the point is returned.
- **The audit log** hides `latitude` and `longitude`, as it hides the street address.
- **Types** regenerated; [api.md](../api.md) §5.1 and §6.1 and the [data model](../data-model.md#farms) updated.
- **Tests (pgTAP):**
  - the public functions never return the exact point unless the farm chose to show it, and round it otherwise;
  - a farm can't set the source, precision, or point directly, or another farm's pin;
  - `set_farm_location()` refuses other roles and points outside the US;
  - changing the address clears the point;
  - the audit log hides the coordinates.
- **As built:** migration `20261203100000_farm_locations.sql`, with the columns, two enums (`farm_location_source`, `farm_location_precision`), the column grants, the clearing trigger, `set_farm_location()`, the server-only `record_farm_geocode()` and `farms_needing_location()`, `request_farm_geocoding()` scheduled at 41 minutes past each hour, the public point in `list_public_farms()` and `get_public_farm()`, and the audit log's hidden fields. `farm_locations.test.sql` has 42 checks; the 44 earlier files pass unchanged. [api.md](../api.md) §5.1, §6.21, §6.22, and §8, the [data model](../data-model.md#farms), [security.md](../security.md), [architecture.md](../architecture.md), [dependencies.md](../dependencies.md), the codebase guide, and AGENTS.md are updated. Types regenerated; `getMyFarm()` reads the farm's own point, and `Farm` leaves out `geocode_attempted_at`.

### 2. Geocoding, the farm's pin, and services · Edge Function and services · **Done (2026-12-04)**

- **`geocode-farm` Edge Function,** with `handler.ts` and `handler.test.ts` like `invite-user`:
  - **Called by a farm** after its address saves: checks the caller owns a farm, reads the farm's address with the secret key, and asks the Census geocoder. On a match, it saves the point (`geocoded`, `address`) and returns it with the address the geocoder matched, which the screen shows for the farm to confirm. With no match, it saves nothing and says so, and the screen asks the farm to place its pin.
  - **Called on a schedule** (`pg_cron` and `pg_net`, like `evidence-cleanup`), hourly: geocodes farms that finished setup but have no point, one at a time. That covers farms set up before this plan, a provider that was down, and the seed.
  - Errors: the provider being down or slow is retryable and never blocks saving the address.
- **Farm service:** `geocodeMyFarm()`, `setFarmLocation(latitude, longitude)`, and `setShowExactLocation(on)`. `getMyFarm()` returns the farm's own point.
- **Farm discovery service:** maps the public `location` onto `PublicFarmSummary` and the farm detail.
- **A distance helper** in `src/utils`: the great-circle distance in miles between two points, and its wording ("About 12 mi").
- **Tests:** the handler with the geocoder and Supabase faked (a match, no match, the provider down, a caller without a farm, the scheduled run); the services' calls and mappings; the distance helper.
- **ZIP fallback, if needed:** when the Census geocoder misses rural addresses often, the function falls back to Nominatim's postal-code search (`zip` precision), within its one-request-a-second limit. Decide after trying the pilot farms' real addresses.
- **As built (the Edge Function):** `supabase/functions/geocode-farm`, with `handler.test.ts` (21 tests) under Jest like the other functions. It uses the geocoder's one-line address endpoint, which accepts state names as the farms store them. Checked on a throwaway database against the live geocoder (2026-12-03): a farm's real address matched and saved in 0.8 s end to end, with the matched address returned; a pin the farm then placed wasn't replaced by a second lookup; an unmatchable address saved no point but recorded the attempt; a member was refused (403) and a call without a session too (401); and the hourly run with the server's key checked the one farm without a point and reported counts only.
- **As built (services, 2026-12-04):**
  - The farm service's `geocodeMyFarm()` (through `functions.invoke`, passing on the function's own errors, and retryable with "Your address is saved" when it can't be reached), `setFarmLocation()` (US points refused before any call), and `setShowExactLocation()`. `FarmGeocodeResult` and `SavedFarmPin` are its types.
  - The farm discovery service gives each farm summary and detail a `point`, `{ latitude, longitude, exact }` or null. It's named `point` because `location` already means the city and state there; an unusable point counts as none.
  - `src/utils/distance.ts`: `distanceInMiles()`, `formatDistance()` and `spokenDistance()`, `sortByDistance()` (farms without a point last), `withinMiles()`, and `NEAR_ME_DISTANCES`.
  - **A fix to step 1:** `set_farm_location()` returned the farm's whole row, which carries `approved_by`, which farms can't read (decided 2026-11-13). Migration `20261204100000_farm_location_return.sql` makes it return only the new point; `farm_locations.test.sql` checks that (43 checks). A new migration, not an edit, since the first may already be applied locally.
  - Tests: the farm service (13 more), the discovery service (1 more, and points in its mappings), and `distance.test.ts` (9). Checked through the real API: placing a pin returns one point and nothing else, and a point outside the US is refused.

### 3. The seed's coordinates · Database · **Done (2026-12-03)**

The seed's addresses aren't real, so it sets fixed points for its farms instead of calling the geocoder: Fern Valley exact and shown exactly, Willow Creek approximate, Juniper Ridge with no point yet. Tests and local runs stay offline. [dev-env-setup.md](../dev-env-setup.md) lists them.

### 4. The map on the Farms tab · Screens · **Done (2026-12-04)**

- **`farm-discovery-map.tsx`** uses `react-native-maps`, and **`farm-discovery-map.web.tsx`** uses Leaflet with the same props. Leaflet touches the browser's `window`, and the web app is first rendered in Node (static output), so it loads only in the browser.
- **Synchronized with the list:** one pin for each farm the search and filters show that has a point (not five). It fits the map to the pins. An approximate point is drawn as a soft circle and an exact one as a pin, so it's clear which is which.
- **Tapping a pin** shows the farm's card, which opens the farm's page.
- **"N farms not on the map"** when some farms have no point.
- **The placeholder drawing and its sample map** (GLE-198) go, along with their tests. Development builds keep `?preview=sample` with sample points.
- **Tests:** the view with points, without points, and filtered; the web map's file loads without `window`.
- **As built:**
  - Packages: `react-native-maps` 1.27.2 (installed with `npx expo install`, so it matches the SDK) and `leaflet` 1.9.4, with `@types/leaflet`. Leaflet is used directly, not through `react-leaflet`.
  - `farm-discovery-map.tsx` (phones) and `farm-discovery-map.web.tsx` (web) share `farm-discovery-map-footer.tsx` and `src/utils/farm-map.ts`. Exact points are green pins; approximate ones are dark pins with a 1 km green circle. At a zoom showing several states the circle is too small to see, so the line under the map explains the colours rather than the circle. The web map is made in a callback ref when its container mounts and removed when it goes; Leaflet is `require`d there, so it runs only in the browser.
  - **Tiles (open question 1, still open):** the web map reads `EXPO_PUBLIC_MAP_TILE_URL` and `EXPO_PUBLIC_MAP_TILE_ATTRIBUTION`, and until a provider is chosen defaults to OpenStreetMap's own tile server, which is fine for development but not public traffic. Recorded as an interim workaround in [dependencies.md](../dependencies.md).
  - `DiscoveryFarm` carries the public `point`, and the samples have sample points (one exact, three approximate, one with none). The empty-state sample map is gone, and the Map pill is disabled while no farms are shown.
  - Jest has no native map, so `jest/react-native-maps.tsx` stands in for it (`moduleNameMapper` in `package.json`), drawing each marker as a labelled button.
  - Tests: `farm-discovery.test.tsx`'s map tests rewritten (32), `farm-discovery-map-web.test.tsx` (5, Leaflet faked), and `farm-map.test.ts` (7). Checked in the web app on a throwaway database with the seed: `/farms` renders on the server without error; the Map shows OpenStreetMap tiles with their credit, Fern Valley's green pin and Willow Creek's dark one; a clicked pin shows its card, which opens the farm's page; and narrowed to Willow Creek, the map zooms in and its circle shows. Phones weren't checked here: that needs Expo Go on a device (step 7).

### 5. The pin on the Location step and in Farm settings · Screens · **Done (2026-12-04)**

- **Location step:** after `Next` saves the address, the app geocodes it and shows "Is this your farm?" with a map, the pin, and the address the geocoder matched. The farm can drag the pin, which saves through `setFarmLocation()`. With no match, the map opens on the farm's state and asks the farm to place its pin. Either way, the farm can go on without a pin; the hourly job tries again.
- **The choice:** "Show my exact location on the public map", off by default, with a line saying that otherwise people see an approximate area. (Open question: whether the consent wording needs a line about this.)
- **Farm settings:** the same map and switch. Saving a new address clears the pin and geocodes the new one.
- **Tests:** the matched, not-matched, dragged, and provider-down states, and the switch.
- **As built:**
  - `farm-pin-map.tsx` (phones: tap the map or drag the pin) and `farm-pin-map.web.tsx` (web: click the map; Leaflet's draggable markers need image icons, so the web pin is a drawn circle and moves by clicking). `farm-location-picker.tsx` shows the pin, a line saying what happened or where the pin came from, **Find my address on the map** when there's no pin, and the exact-location switch. `useFarmPin()` does the geocoding, placing, and switch, and hands the farm read again to `setFarm()`. With no pin the map opens on the farm's state (`src/constants/us-state-centers.ts`, rough centres for the 50 states and DC).
  - **Location step:** `Next` saves the address and turns the same screen into "Is this your farm?", which looks the address up. `Back` returns to the address; `Next` goes on to Profile, with or without a pin. The save now uses `setFarm()` in place of `auth.reload()`: reloading shows the loading screen, which left the step for Profile before the farm saw its pin. The unit test missed this, since its faked reload doesn't route; the browser check caught it.
  - **Farm settings:** a **Map location** card after Location. Saving a new address looks the new one up; while the address fields hold unsaved changes, it says to save first.
  - Messages say to tap the map, which works everywhere; phones can also drag.
  - Tests: `farm-setup-flow.test.tsx` (6: a match, no match with a tapped pin and the switch, the lookup down, and the existing flow), `farm-settings.test.tsx` (13, 6 for the map), and `farm-pin-map-web.test.tsx` (7, with every state's starting view). Checked in the web app on a throwaway database with the seed and `geocode-farm` served, against the live geocoder: a new farm's real address matched with its pin, a click moved the pin and saved it as the farm's own, the switch saved, `Next` reached Profile, and Fern Valley's Farm settings showed its pin.

### 6. Farms near me · Screens · **Done (2026-12-04)**

- **A `Near me` control** on the Farms tab asks for the device's location (`expo-location`, foreground only; the browser's prompt on web). It sorts the list by distance, adds the distance to each card ("About 12 mi"), and offers distances to narrow to: 10, 25, 50, and 100 miles. It combines with search and the filters.
- **On the map,** it centres on the member, with their own location marked.
- **Refused or unavailable location:** says why, and the list and map work as before.
- **Nothing about the member's location is sent or stored.**
- **Tests:** sorting and narrowing with the distance helper; refused permission; farms without a point last.
- **As built:**
  - `expo-location` 57.0.24 (installed with `npx expo install`; it's in Expo Go, and on web it's the browser's prompt). `useDeviceLocation()` asks only when Near me is turned on, at balanced accuracy, and gives asking, on, refused, or unavailable; turning it off while it's asking wins. Its config plugin's permission message waits for store builds, like `expo-image-picker`'s ([dependencies.md](../dependencies.md)).
  - The Farms tab's **Near me** pill and sheet (any distance, 10, 25, 50, or 100 miles, or off), the line under the pills, cards with " · About N mi" (and the distance in their screen-reader label), "No farms within N miles" with **Show any distance**, and the member's blue dot on both maps, kept in view. The route holds the location and passes it to the view; farm browsing is called exactly as before.
  - Tests: `farm-discovery.test.tsx` (8 for Near me on the view, and 1 on the route checking farm browsing is never sent the location), `device-location.test.ts` (5), and 1 more in `farm-discovery-map-web.test.tsx`. Checked in the web app on a throwaway database with the seed, with the browser's location set near Hood River: Willow Creek first at about 1 mile and Fern Valley at about 625; 25 miles left only Willow Creek; the map showed its pin, circle, and the member's dot; none of the 24 requests to the API carried the location; and with location refused, the tab said why and still listed both farms.

### 7. Docs and final check · **Docs done (2026-12-04); by-hand checks left**

- **Specs:** [api.md](../api.md) §5.1 and §6.1 and a section for `set_farm_location()` and `geocode-farm`; the [data model](../data-model.md#farms); [security.md](../security.md) on location privacy; [architecture.md](../architecture.md) where it lists Edge Functions; [dependencies.md](../dependencies.md): the Census geocoder, the map tile provider, Apple and Google maps, and Nominatim if used, replacing the deferred-map note; [user-flows.md](../design/user-flows.md) Flow 1's Location step and Browsing farms; [ui-spec.md](../design/ui-spec.md); the [codebase guide](../codebase-guide.md); and [dev-env-setup.md](../dev-env-setup.md), with the tile provider's key in `.env.example` (a public, domain-restricted key, never the secret key).
- **The badges plan's** step 3.5 and the iteration plan's 5A point here.
- **By hand,** on a phone in Expo Go and on web:
  - Register a farm with a real address: the Location step shows its pin and the matched address. Drag the pin; turn on exact location.
  - With an address the geocoder can't match, place the pin by hand.
  - As a member, the map shows every listed farm with a point; filters and search change the pins and the list together; tapping a pin opens the farm.
  - A farm that hasn't turned on exact location shows an approximate area, and its exact point appears in no response (checked in the browser's network panel).
  - Near me: allow location, sort and narrow by distance; refuse it, and the tab still works.
  - Change a farm's address in Farm settings: its old pin disappears and the new one appears.
- Then `npm run verify` and CI pass.
- **Progress, 2026-12-04:**
  - **Docs:** every document above checked against what was built. Lines that still had the pin deferred or the map a placeholder are fixed: [api.md](../api.md) §6.1 (setup and Farm settings), [ui-spec.md](../design/ui-spec.md)'s setup notes, [dev-env-setup.md](../dev-env-setup.md)'s farm setup note (plus a line on the optional tile settings), [architecture.md](../architecture.md)'s stack table (a Maps row) and its list of Edge Functions, and [dependencies.md](../dependencies.md) (Maps moved from Deferred integrations to Services). The [badges plan](badges-and-discovery-plan.md)'s status and step 3.5 point here, and so do the [registration](farm-registration-plan.md) and [auth](auth-implementation-plan.md) plans where they deferred the pin. All 420 relative links in the docs resolve. The iteration plan isn't kept in the repository, so its 5A isn't changed here.
  - **Checks:** typecheck and lint clean; Jest 1136 tests in 80 suites; pgTAP 1254 checks in 45 files, on a throwaway database. CI runs when the pull request is opened.
  - **By hand on web, done in steps 4 to 6:** the member's map with filters and search moving the pins and list together, and a pin opening its farm; the pin at setup with a match, a click moving it, and the switch; Near me allowed, narrowed, and refused.
  - **Left on web:** an address the geocoder can't match, placed by hand; changing the address in Farm settings; and the network-panel check that an approximate farm's exact point appears in no response.
  - **Left on a phone (Expo Go):** the whole list, including dragging the pin, Apple or Google Maps drawing the pins and circles, and the location prompt.

## Open questions

1. **Map tiles on web:** which provider (MapTiler, Stadia Maps, or another free tier). OpenStreetMap's own tile servers don't allow app use at volume. The key is public and limited to our domains.
2. **The consent wording:** whether farms' consent needs a line about the map (for the client).
3. **How far a farm may move its pin** from the geocoded point, if at all. A limit stops a farm placing itself somewhere misleading; 25 miles would allow a long farm road.
4. **Android release builds** need a Google Maps key in `app.json`. Expo Go doesn't, so this waits for a store build.

## Later

- Server-side "near" queries, with PostGIS and an index, once browsing pages on the server instead of loading every farm.
- A "near a place" search (typing a town or ZIP), which would need geocoding the member's search.
- Clustering pins, if the pilot grows past a few dozen farms.
