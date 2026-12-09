// Farm discovery for community members (Figma community-farms, -empty, and
// -map, December community design; GLE-157, GLE-198, and GLE-199).
// Presentation only: data comes from src/app/(app)/(community)/farms.tsx
// through use-farm-discovery.ts. The list and the map show the same farms.

import { type ReactNode, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  CommunityLoading,
  CommunityMessageCard,
  CommunityShell,
  communityNav,
} from '@/components/community-ui';
import { FarmDiscoveryCard } from '@/components/farm-discovery-card';
import { FarmDiscoveryMap } from '@/components/farm-discovery-map';
import { FarmListIcon, FarmMapIcon, FarmSearchIcon, FilterChevronDownIcon } from '@/components/icons';
import { ReviewQueueSheet } from '@/components/review-queue-sheet';
import { HomeSampleLabel } from '@/components/role-home-ui';
import { CommunityColors, CommunityLayout, CommunityType } from '@/constants/community-theme';
import { MobileLayout } from '@/constants/theme';
import { usStateName } from '@/constants/us-states';
import type { DeviceLocation } from '@/hooks/use-device-location';
import type { FarmDiscoveryData, FarmPractice } from '@/hooks/use-farm-discovery';
import type { HomeData } from '@/hooks/use-role-home-data';
import type { ProductCategory } from '@/services/farm-discovery-service';
import { NEAR_ME_DISTANCES, sortByDistance, withinMiles } from '@/utils/distance';
import { filterFarms, type FarmDiscoveryFilters } from '@/utils/farm-discovery';

export interface FarmDiscoveryViewProps {
  state: HomeData<FarmDiscoveryData>;
  /** Check again (empty) and Retry (error). */
  onRefetch: () => void;
  /** The Home item in the bottom bar. */
  onHome: () => void;
  /** The Volunteer item in the bottom bar. */
  onVolunteer?: () => void;
  /** The Wallet item in the bottom bar. */
  onWallet?: () => void;
  /** Opens a farm's page. */
  onOpenFarm?: (farmId: string) => void;
  /**
   * Farms near me (farm map plan step 6): the member's location, asked for
   * only when they turn it on. Distances are worked out here, on the device.
   */
  nearMe?: { location: DeviceLocation; onRequest: () => void; onTurnOff: () => void };
}

type Mode = 'list' | 'map';
type FilterSheet = 'product' | 'badge' | 'state' | 'near';

const NEAR_ME_OPTIONS = [
  { value: 'any', label: 'Any distance' },
  ...NEAR_ME_DISTANCES.map((miles) => ({ value: String(miles), label: `Within ${miles} miles` })),
  { value: 'off', label: 'Turn off Near me' },
];

/** What the line under the filters says about Near me, or null when there's nothing to say. */
export function nearMeMessage(location: DeviceLocation | undefined): { text: string; problem: boolean } | null {
  switch (location?.status) {
    case 'asking':
      return { text: 'Finding where you are…', problem: false };
    case 'on':
      return { text: 'Nearest first. Distances are worked out on your device; your location isn’t sent or saved.', problem: false };
    case 'denied':
      return { text: 'Wundergrow can’t use your location. Allow location access for this app or site to see farms near you.', problem: true };
    case 'unavailable':
      return { text: 'Your location isn’t available right now. Check that location services are on, then try Near me again.', problem: true };
    default:
      return null;
  }
}
type ProductFilter = ProductCategory | 'all';
type BadgeFilter = FarmPractice | 'all';

const PRACTICE_LABELS: Record<FarmPractice, string> = {
  'soil-health': 'Soil Health',
  'cover-cropping': 'Cover Cropping',
  'no-till': 'No-Till',
  'water-care': 'Water Care',
  biodiversity: 'Biodiversity',
  community: 'Community',
};

const PRODUCT_FILTER_OPTIONS: { value: ProductCategory; label: string }[] = [
  { value: 'vegetables', label: 'Vegetables' },
  { value: 'fruits', label: 'Fruits' },
  { value: 'grains', label: 'Grains' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'eggs', label: 'Eggs' },
  { value: 'honey', label: 'Honey' },
  { value: 'herbs', label: 'Herbs' },
  { value: 'flowers', label: 'Flowers' },
  { value: 'meat', label: 'Meat' },
  { value: 'poultry', label: 'Poultry' },
  { value: 'other', label: 'Other' },
];

export function FarmDiscoveryView({ state, onRefetch, onHome, onVolunteer, onWallet, onOpenFarm, nearMe }: FarmDiscoveryViewProps) {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<Mode>('list');
  const [sheet, setSheet] = useState<FilterSheet | null>(null);
  const [product, setProduct] = useState<ProductFilter>('all');
  const [badge, setBadge] = useState<BadgeFilter>('all');
  const [farmState, setFarmState] = useState('all');
  const [limit, setLimit] = useState<number | null>(null);
  const farms = useMemo(() => (state.status === 'ready' ? state.data.farms : []), [state]);
  const shown = useMemo(() => filterFarms(farms, query, {
    productCategory: product === 'all' ? undefined : product,
    practice: badge === 'all' ? undefined : badge,
    state: farmState === 'all' ? undefined : farmState,
  } satisfies FarmDiscoveryFilters), [badge, farmState, farms, product, query]);
  // With Near me on: nearest first, farms without a point last, and only
  // those within the chosen distance when there is one.
  const origin = nearMe?.location.status === 'on' ? nearMe.location.point : null;
  const ranked = useMemo(() => {
    if (!origin) return shown.map((item) => ({ item, miles: null as number | null }));
    const sorted = sortByDistance(shown, (farm) => farm.point, origin);
    return limit === null ? sorted : withinMiles(sorted, limit);
  }, [shown, origin, limit]);
  const visible = useMemo(() => ranked.map((entry) => entry.item), [ranked]);
  const nearMeNote = nearMeMessage(nearMe?.location);
  const ready = state.status === 'ready';
  const filtersActive = product !== 'all' || badge !== 'all' || farmState !== 'all';
  const sample = ready && state.sample === true;

  const productOptions = useMemo(() => {
    const used = new Set(farms.flatMap(farm => farm.productCategories));
    return [{ value: 'all' as const, label: 'All products' }, ...PRODUCT_FILTER_OPTIONS.filter(option => used.has(option.value))];
  }, [farms]);
  const badgeOptions = useMemo(() => {
    const used = new Set(farms.flatMap(farm => farm.badges.map(item => item.practice)));
    return [{ value: 'all' as const, label: 'All badges' }, ...Object.entries(PRACTICE_LABELS)
      .filter(([value]) => used.has(value as FarmPractice))
      .map(([value, label]) => ({ value: value as FarmPractice, label }))];
  }, [farms]);
  const stateOptions = useMemo(() => [{ value: 'all', label: 'All states' }, ...Array.from(new Set(farms.map(farm => farm.state)))
    .filter(Boolean)
    .sort((a, b) => usStateName(a).localeCompare(usStateName(b)))
    .map(value => ({ value, label: usStateName(value) }))], [farms]);

  function clearDiscovery() {
    setQuery('');
    setProduct('all');
    setBadge('all');
    setFarmState('all');
    setLimit(null);
  }

  function chooseNearMe(value: string) {
    if (value === 'off') nearMe?.onTurnOff();
    setLimit(value === 'off' || value === 'any' ? null : Number(value));
    setSheet(null);
  }

  let body: ReactNode;
  if (state.status === 'loading') {
    body = <CommunityLoading label="Loading farms…" />;
  } else if (state.status === 'error') {
    body = (
      <CommunityMessageCard
        alert
        title="Couldn’t load farms"
        message="Check your connection and try again."
        action={{ label: 'Retry', onPress: onRefetch, tone: 'leaf' }}
      />
    );
  } else if (state.status === 'unavailable') {
    body = <CommunityMessageCard title="Not connected yet" message="Farms will appear here once farm listings are connected." />;
  } else if (farms.length === 0) {
    // Figma community-farms-empty.
    body = (
      <CommunityMessageCard
        title="Good things are growing"
        message={'Farms will appear here.\nCheck back as we grow.'}
        action={{ label: 'Check again', onPress: onRefetch, tone: 'leaf' }}
      />
    );
  } else if (shown.length === 0) {
    // TODO(design): no "no results" frame; the empty card's layout.
    body = (
      <CommunityMessageCard
        title="No farms found"
        message="No farms match your search or filters. Try another selection."
        action={{ label: filtersActive ? 'Clear filters' : 'Clear search', onPress: clearDiscovery, tone: 'leaf' }}
      />
    );
  } else if (visible.length === 0) {
    // Only Near me's distance can leave nothing here.
    body = (
      <CommunityMessageCard
        title={`No farms within ${limit} miles`}
        message="Try a larger distance."
        action={{ label: 'Show any distance', onPress: () => setLimit(null), tone: 'leaf' }}
      />
    );
  } else if (mode === 'map') {
    body = <FarmDiscoveryMap farms={visible} onOpen={onOpenFarm} userLocation={origin} />;
  } else {
    body = (
      <View style={styles.list}>
        {ranked.map(({ item, miles }) => (
          <FarmDiscoveryCard key={item.id} farm={item} onOpen={onOpenFarm} miles={origin ? miles : undefined} />
        ))}
      </View>
    );
  }

  // The floating Map button (Figma "Show farm map"); List on the map. Hidden
  // while there are no farms to show.
  const nearMeOn = nearMe?.location.status === 'on';
  const nearMeLabel = nearMeOn ? (limit === null ? 'Near me' : `Within ${limit} mi`) : nearMe?.location.status === 'asking' ? 'Finding you…' : 'Near me';
  const toggle = ready && visible.length > 0 ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={mode === 'map' ? 'Show farm list' : 'Show farm map'}
      onPress={() => setMode(mode === 'map' ? 'list' : 'map')}
      style={({ pressed }) => [styles.floating, pressed && styles.pressed]}
    >
      <View style={styles.icon}>{mode === 'list' ? <FarmMapIcon /> : <FarmListIcon />}</View>
      <Text style={[CommunityType.subheading, styles.forest]}>{mode === 'list' ? 'Map' : 'List'}</Text>
    </Pressable>
  ) : undefined;
  const filtersDisabled = !ready || farms.length === 0;

  return (
    <CommunityShell
      title="Discover Farms"
      nav={communityNav('Farms', { onHome, onVolunteer, onWallet })}
      aboveNav={toggle}
      keyboardShouldPersistTaps="handled"
    >
      {sample && <HomeSampleLabel />}
      <View style={styles.controls}>
        <View style={styles.search}>
          <View style={styles.icon}>
            <FarmSearchIcon />
          </View>
          <TextInput
            accessibilityLabel="Search farms"
            accessibilityHint="Filters farms by name or city"
            value={query}
            onChangeText={setQuery}
            editable={ready}
            placeholder="Search farms"
            placeholderTextColor={CommunityColors.darkGray}
            returnKeyType="search"
            autoCorrect={false}
            style={[CommunityType.body, styles.searchInput]}
          />
        </View>
        <View accessibilityLabel="Farm filters" style={styles.filterRow}>
          <FilterPill
            label={product === 'all' ? 'Products' : productOptions.find(option => option.value === product)?.label ?? 'Products'}
            accessibilityLabel={`Products: ${productOptions.find(option => option.value === product)?.label ?? 'All products'}`}
            active={product !== 'all'} disabled={filtersDisabled} onPress={() => setSheet('product')}
          />
          <FilterPill
            label={badge === 'all' ? 'Badges' : PRACTICE_LABELS[badge]}
            accessibilityLabel={`Badges: ${badge === 'all' ? 'All badges' : PRACTICE_LABELS[badge]}`}
            active={badge !== 'all'} disabled={filtersDisabled} onPress={() => setSheet('badge')}
          />
          <FilterPill
            label={farmState === 'all' ? 'State' : usStateName(farmState)}
            accessibilityLabel={`State: ${farmState === 'all' ? 'All states' : usStateName(farmState)}`}
            active={farmState !== 'all'} disabled={filtersDisabled} onPress={() => setSheet('state')}
          />
          {nearMe && (
            <FilterPill
              label={nearMeLabel}
              accessibilityLabel={nearMeOn ? `Near me: ${limit === null ? 'any distance' : `within ${limit} miles`}` : 'Near me'}
              active={nearMeOn}
              disabled={filtersDisabled || nearMe.location.status === 'asking'}
              onPress={() => (nearMeOn ? setSheet('near') : nearMe.onRequest())}
            />
          )}
        </View>
        {nearMeNote && (
          <Text
            accessibilityLiveRegion="polite"
            accessibilityRole={nearMeNote.problem ? 'alert' : undefined}
            style={[CommunityType.caption, { color: nearMeNote.problem ? CommunityColors.danger : CommunityColors.darkGray }]}
          >
            {nearMeNote.text}
          </Text>
        )}
      </View>
      {body}

      <ReviewQueueSheet<ProductFilter>
        visible={sheet === 'product'} title="Products"
        description="Show farms offering one product category, or every category."
        options={productOptions} selected={product}
        onSelect={(value) => { setProduct(value); setSheet(null); }} onClose={() => setSheet(null)}
      />
      <ReviewQueueSheet<BadgeFilter>
        visible={sheet === 'badge'} title="Badges"
        description="Show farms with one earned badge, or every badge."
        options={badgeOptions} selected={badge}
        onSelect={(value) => { setBadge(value); setSheet(null); }} onClose={() => setSheet(null)}
      />
      <ReviewQueueSheet<string>
        visible={sheet === 'state'} title="State"
        description="Show farms in one state, or every state."
        options={stateOptions} selected={farmState}
        onSelect={(value) => { setFarmState(value); setSheet(null); }} onClose={() => setSheet(null)}
      />
      <ReviewQueueSheet<string>
        visible={sheet === 'near'} title="Near me"
        description="Show farms nearest first, and only those within a distance if you like."
        options={NEAR_ME_OPTIONS} selected={limit === null ? 'any' : String(limit)}
        onSelect={chooseNearMe} onClose={() => setSheet(null)}
      />
    </CommunityShell>
  );
}

/** A filter: white with a Mist border; Light Mist with a Leaf border once chosen. */
function FilterPill({ label, accessibilityLabel, active, disabled, onPress }: {
  label: string;
  accessibilityLabel: string;
  active: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected: active }} disabled={disabled} onPress={onPress}
      style={[styles.filterPill, active && styles.filterActive, disabled && styles.disabled]}>
      <Text numberOfLines={1} style={[CommunityType.caption, styles.filterText, active && styles.filterTextActive]}>{label}</Text>
      <View style={styles.filterIcon}><FilterChevronDownIcon /></View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  controls: { gap: CommunityLayout.sectionGap },
  // The frame's "Farm results" gap.
  list: { gap: 10 },
  forest: { color: CommunityColors.forest },
  icon: { width: CommunityLayout.chevron, height: CommunityLayout.chevron },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: CommunityLayout.listGap,
    height: CommunityLayout.searchHeight,
    paddingHorizontal: CommunityLayout.cardPadding,
    borderWidth: 1,
    borderColor: CommunityColors.mist,
    borderRadius: 999,
    backgroundColor: CommunityColors.white,
  },
  searchInput: { flex: 1, minWidth: 0, height: '100%', color: CommunityColors.forest },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: CommunityLayout.listGap },
  filterPill: {
    minHeight: MobileLayout.minTouchTarget,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: CommunityLayout.pillPaddingX,
    borderWidth: 1,
    borderColor: CommunityColors.mist,
    borderRadius: 999,
    backgroundColor: CommunityColors.white,
  },
  filterActive: { borderColor: CommunityColors.leaf, backgroundColor: CommunityColors.lightMist },
  filterText: { flexShrink: 1, color: CommunityColors.forest },
  filterTextActive: { fontWeight: '600' },
  filterIcon: { width: 18, height: 18 },
  floating: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: CommunityLayout.listGap,
    padding: CommunityLayout.floatingButtonPadding,
    borderWidth: 2,
    borderColor: CommunityColors.forest,
    borderRadius: CommunityLayout.cardRadius,
    backgroundColor: CommunityColors.lime,
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
});
