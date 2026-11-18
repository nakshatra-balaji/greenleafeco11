// Farm discovery for community members (Figma community-farms, -pressed,
// -loading, -empty, and -map; GLE-157, GLE-198, and GLE-199). Presentation only: data comes from
// src/app/(app)/(community)/farms.tsx through use-farm-discovery.ts.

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
import { sampleDiscoveryFarms } from '@/constants/farm-discovery-samples';
import { HomeLayout, Radii, Sizes, Typography } from '@/constants/theme';
import { usStateName } from '@/constants/us-states';
import type { FarmDiscoveryData, FarmPractice } from '@/hooks/use-farm-discovery';
import type { HomeData } from '@/hooks/use-role-home-data';
import { useTheme } from '@/hooks/use-theme';
import type { ProductCategory } from '@/services/farm-discovery-service';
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
}

type Mode = 'list' | 'map';
type FilterSheet = 'product' | 'badge' | 'state';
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

export function FarmDiscoveryView({ name, state, onRefetch, onHome, onVolunteer, onWallet, onOpenFarm }: FarmDiscoveryViewProps) {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<Mode>('list');
  const [demo, setDemo] = useState(false);
  const [sheet, setSheet] = useState<FilterSheet | null>(null);
  const [product, setProduct] = useState<ProductFilter>('all');
  const [badge, setBadge] = useState<BadgeFilter>('all');
  const [farmState, setFarmState] = useState('all');
  const realFarms = useMemo(() => (state.status === 'ready' ? state.data.farms : []), [state]);
  const farms = useMemo(() => demo && realFarms.length === 0 ? sampleDiscoveryFarms() : realFarms, [demo, realFarms]);
  const shown = useMemo(() => filterFarms(farms, query, {
    productCategory: product === 'all' ? undefined : product,
    practice: badge === 'all' ? undefined : badge,
    state: farmState === 'all' ? undefined : farmState,
  } satisfies FarmDiscoveryFilters), [badge, farmState, farms, product, query]);
  const ready = state.status === 'ready';
  const filtersActive = product !== 'all' || badge !== 'all' || farmState !== 'all';
  const sample = ready && (state.sample === true || demo);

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
  }

  function showDemoMap() {
    clearDiscovery();
    setDemo(true);
    setMode('map');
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
        onAction={() => { setDemo(false); onRefetch(); }}
      />
    );
  } else if (shown.length === 0) {
    // TODO(design): no "no results" frame; the Playful empty state (ui-spec §3.11, §8).
    body = (
      <EmptyState title="No farms found" message="No farms match your search or filters. Try another selection."
        action={filtersActive ? 'Clear filters' : 'Clear search'} onAction={clearDiscovery} />
    );
  } else if (mode === 'map') {
    body = <FarmDiscoveryMap farms={shown} onOpen={onOpenFarm} />;
  } else {
    body = (
      <View style={styles.list}>
        {shown.map((farm) => (
          <FarmDiscoveryCard key={farm.id} farm={farm} onOpen={onOpenFarm} />
        ))}
      </View>
    );
  }

  // The Figma map is a labeled demo when no live farms exist. Other states
  // keep the control disabled until there is something safe to show.
  const emptyDemoAvailable = ready && realFarms.length === 0;
  const toggleEnabled = ready && (shown.length > 0 || emptyDemoAvailable);
  const toggleLabel = mode === 'map' ? 'Show farm list' : emptyDemoAvailable ? 'Show sample farm map' : 'Show farm map';
  const toggle = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={toggleLabel}
      accessibilityState={{ disabled: !toggleEnabled }}
      disabled={!toggleEnabled}
      onPress={() => {
        if (mode === 'map') setMode('list');
        else if (emptyDemoAvailable) showDemoMap();
        else setMode('map');
      }}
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
