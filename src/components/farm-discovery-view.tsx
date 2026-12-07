// Farm discovery for community members (Figma community-farms, -pressed,
// -loading, -empty, and -map; GLE-157, GLE-198, and GLE-199). Presentation only: data comes from
// src/app/(app)/(community)/farms.tsx through use-farm-discovery.ts. The map
// is a real one since the farm map plan's step 4; the list and the map show
// the same farms.

import { type ReactNode, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ErrorBanner } from '@/components/error-banner';
import { FarmDiscoveryCard, FarmDiscoveryCardLoading } from '@/components/farm-discovery-card';
import { FarmDiscoveryMap } from '@/components/farm-discovery-map';
import {
  FarmListIcon,
  FarmMapIcon,
  FarmSearchIcon,
  FilterChevronDownIcon,
  NavFarmsSelectedIcon,
  NavHomeOutlineIcon,
  NavVolunteerIcon,
  NavWalletIcon,
  QueueEmptyLeafIcon,
} from '@/components/icons';
import { ReviewQueueSheet } from '@/components/review-queue-sheet';
import { HomeActionButton, HomeCard, HomeMutedText, HomeSampleLabel, HomeShell } from '@/components/role-home-ui';
import { HomeLayout, Radii, Sizes, Typography } from '@/constants/theme';
import { usStateName } from '@/constants/us-states';
import type { DeviceLocation } from '@/hooks/use-device-location';
import type { FarmDiscoveryData, FarmPractice } from '@/hooks/use-farm-discovery';
import type { HomeData } from '@/hooks/use-role-home-data';
import { useTheme } from '@/hooks/use-theme';
import type { ProductCategory } from '@/services/farm-discovery-service';
import { NEAR_ME_DISTANCES, sortByDistance, withinMiles } from '@/utils/distance';
import { filterFarms, type FarmDiscoveryFilters } from '@/utils/farm-discovery';

export interface FarmDiscoveryViewProps {
  name: string;
  state: HomeData<FarmDiscoveryData>;
  /** Check again (empty) and Retry (error). */
  onRefetch: () => void;
  /** The Home item in the bottom bar. */
  onHome: () => void;
  /** The Volunteer item in the bottom bar. */
  onVolunteer?: () => void;
  /** The Wallet item in the bottom bar. */
  onWallet?: () => void;
  /** Opens a farm's page. Undefined until that page is designed and built. */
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
      return { text: 'Green Leaf can’t use your location. Allow location access for this app or site to see farms near you.', problem: true };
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

export function FarmDiscoveryView({ name, state, onRefetch, onHome, onVolunteer, onWallet, onOpenFarm, nearMe }: FarmDiscoveryViewProps) {
  const theme = useTheme();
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

  const nav = [
    { label: 'Home', icon: <NavHomeOutlineIcon />, onPress: onHome },
    { label: 'Farms', icon: <NavFarmsSelectedIcon />, selected: true },
    { label: 'Volunteer', icon: <NavVolunteerIcon />, onPress: onVolunteer },
    { label: 'Wallet', icon: <NavWalletIcon />, onPress: onWallet },
  ];

  let body: ReactNode;
  if (state.status === 'loading') {
    body = (
      <View accessible accessibilityLabel="Loading farms" accessibilityState={{ busy: true }} style={styles.list}>
        <FarmDiscoveryCardLoading />
        <FarmDiscoveryCardLoading />
        <FarmDiscoveryCardLoading />
      </View>
    );
  } else if (state.status === 'error') {
    // TODO(design): no error frame; ui-spec §8's failed-load box with Retry.
    body = (
      <View style={styles.list}>
        <ErrorBanner message="We couldn't load farms. Check your connection and try again." />
        <HomeActionButton variant="community" tone="secondary" label="Retry" onPress={onRefetch} />
      </View>
    );
  } else if (state.status === 'unavailable') {
    body = (
      <HomeCard variant="community" style={styles.cardPadding}>
        <HomeMutedText>Farms will appear here once farm listings are connected.</HomeMutedText>
      </HomeCard>
    );
  } else if (farms.length === 0) {
    body = (
      <EmptyState
        title="Good things are growing"
        message={'Farms will appear here.\nCheck back as we grow.'}
        action="Check again"
        onAction={onRefetch}
      />
    );
  } else if (shown.length === 0) {
    // TODO(design): no "no results" frame; the Playful empty state (ui-spec §3.11, §8).
    body = (
      <EmptyState title="No farms found" message="No farms match your search or filters. Try another selection."
        action={filtersActive ? 'Clear filters' : 'Clear search'} onAction={clearDiscovery} />
    );
  } else if (visible.length === 0) {
    // Only Near me's distance can leave nothing here.
    body = (
      <EmptyState title={`No farms within ${limit} miles`} message="Try a larger distance."
        action="Show any distance" onAction={() => setLimit(null)} />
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

  // TODO(design): the frames show the pill in every state; it's disabled
  // while there are no farms to show.
  const toggleEnabled = ready && visible.length > 0;
  const nearMeOn = nearMe?.location.status === 'on';
  const nearMeLabel = nearMeOn ? (limit === null ? 'Near me' : `Within ${limit} mi`) : nearMe?.location.status === 'asking' ? 'Finding you…' : 'Near me';
  const toggle = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={mode === 'map' ? 'Show farm list' : 'Show farm map'}
      accessibilityState={{ disabled: !toggleEnabled }}
      disabled={!toggleEnabled}
      onPress={() => setMode(mode === 'map' ? 'list' : 'map')}
      style={[styles.pill, { backgroundColor: theme.accent }, !toggleEnabled && styles.disabled]}
    >
      <View style={styles.pillIcon}>{mode === 'list' ? <FarmMapIcon /> : <FarmListIcon />}</View>
      <Text style={[Typography.homeSmall, { color: theme.forest }]}>{mode === 'list' ? 'Map' : 'List'}</Text>
    </Pressable>
  );

  return (
    <HomeShell variant="community" name={name} pageTitle="Discover farms" nav={nav} aboveNav={toggle}>
      {sample && <HomeSampleLabel />}
      <View style={[styles.search, { backgroundColor: theme.white, borderColor: theme.gray3 }]}>
        <View style={styles.searchIcon}>
          <FarmSearchIcon />
        </View>
        <TextInput
          accessibilityLabel="Search farms"
          accessibilityHint="Filters farms by name or city"
          value={query}
          onChangeText={setQuery}
          editable={ready}
          placeholder="Search farms"
          placeholderTextColor={theme.gray2}
          returnKeyType="search"
          autoCorrect={false}
          style={[Typography.homeSmall, styles.searchInput, { color: theme.forest }]}
        />
      </View>
      <View accessibilityLabel="Farm filters" style={styles.filterRow}>
        <FilterPill
          label={product === 'all' ? 'Products' : productOptions.find(option => option.value === product)?.label ?? 'Products'}
          accessibilityLabel={`Products: ${productOptions.find(option => option.value === product)?.label ?? 'All products'}`}
          active={product !== 'all'} disabled={!ready || farms.length === 0} onPress={() => setSheet('product')}
        />
        <FilterPill
          label={badge === 'all' ? 'Badges' : PRACTICE_LABELS[badge]}
          accessibilityLabel={`Badges: ${badge === 'all' ? 'All badges' : PRACTICE_LABELS[badge]}`}
          active={badge !== 'all'} disabled={!ready || farms.length === 0} onPress={() => setSheet('badge')}
        />
        <FilterPill
          label={farmState === 'all' ? 'State' : usStateName(farmState)}
          accessibilityLabel={`State: ${farmState === 'all' ? 'All states' : usStateName(farmState)}`}
          active={farmState !== 'all'} disabled={!ready || farms.length === 0} onPress={() => setSheet('state')}
        />
        {nearMe && (
          <FilterPill
            label={nearMeLabel}
            accessibilityLabel={nearMeOn ? `Near me: ${limit === null ? 'any distance' : `within ${limit} miles`}` : 'Near me'}
            active={nearMeOn}
            disabled={!ready || farms.length === 0 || nearMe.location.status === 'asking'}
            onPress={() => (nearMeOn ? setSheet('near') : nearMe.onRequest())}
          />
        )}
      </View>
      {nearMeNote && (
        <Text
          accessibilityLiveRegion="polite"
          accessibilityRole={nearMeNote.problem ? 'alert' : undefined}
          style={[Typography.homeCaption, { color: nearMeNote.problem ? theme.danger : theme.gray2 }]}
        >
          {nearMeNote.text}
        </Text>
      )}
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
    </HomeShell>
  );
}

/** The Playful empty state (ui-spec §3.11): leaf emblem, title, message, and a Lime action. */
function EmptyState({ title, message, action, onAction }: {
  title: string;
  message: string;
  action: string;
  onAction: () => void;
}) {
  const theme = useTheme();
  return (
    <HomeCard variant="community" style={styles.empty}>
      <View style={[styles.emblem, { backgroundColor: theme.mist }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.emblemIcon}>
          <QueueEmptyLeafIcon />
        </View>
      </View>
      <Text accessibilityRole="header" style={[Typography.homeTitle, styles.centered, { color: theme.forest }]}>
        {title}
      </Text>
      <Text style={[Typography.homeBody, styles.centered, { color: theme.gray2 }]}>{message}</Text>
      <HomeActionButton variant="community" tone="secondary" label={action} onPress={onAction} style={styles.stretch} />
    </HomeCard>
  );
}

function FilterPill({ label, accessibilityLabel, active, disabled, onPress }: {
  label: string;
  accessibilityLabel: string;
  active: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected: active }} disabled={disabled} onPress={onPress}
      style={[styles.filterPill, {
        backgroundColor: active ? theme.mist : theme.white,
        borderColor: active ? theme.primary : theme.gray4,
      }, disabled && styles.disabled]}>
      <Text numberOfLines={1}
        style={[active ? Typography.homeSmallBold : Typography.homeSmall, styles.filterText, { color: theme.forest }]}>{label}</Text>
      <View style={styles.filterIcon}><FilterChevronDownIcon /></View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cardPadding: { padding: HomeLayout.cardPadding },
  list: { gap: HomeLayout.discoveryGap },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HomeLayout.itemGap,
    height: Sizes.searchField,
    paddingHorizontal: HomeLayout.discoveryCardPadding,
    borderWidth: Sizes.hairline,
    borderRadius: Radii.round,
  },
  searchIcon: { width: Sizes.homeIcon, height: Sizes.homeIcon },
  searchInput: { flex: 1, minWidth: 0, height: '100%' },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterPill: {
    minHeight: 42,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderWidth: Sizes.hairline,
    borderRadius: Radii.round,
  },
  filterText: { flexShrink: 1 },
  filterIcon: { width: 18, height: 18 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: HomeLayout.itemGap,
    width: Sizes.discoveryPillWidth,
    height: Sizes.discoveryPillHeight,
    borderRadius: Radii.round,
  },
  pillIcon: { width: Sizes.homeIcon, height: Sizes.homeIcon },
  disabled: { opacity: 0.5 },
  empty: { alignItems: 'center', padding: HomeLayout.emptyPadding, gap: HomeLayout.emptyGap },
  emblem: {
    width: Sizes.queueEmblem,
    height: Sizes.queueEmblem,
    borderRadius: Radii.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemIcon: { width: Sizes.queueEmblemIcon, height: Sizes.queueEmblemIcon },
  centered: { textAlign: 'center' },
  stretch: { alignSelf: 'stretch' },
});
