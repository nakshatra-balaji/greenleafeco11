// Farm discovery for community members (Figma community-farms, -pressed,
// -loading, -empty, and -map; GLE-157). Presentation only: data comes from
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
  NavFarmsSelectedIcon,
  NavHomeOutlineIcon,
  NavVolunteerIcon,
  NavWalletIcon,
  QueueEmptyLeafIcon,
} from '@/components/icons';
import { HomeActionButton, HomeCard, HomeMutedText, HomeSampleLabel, HomeShell } from '@/components/role-home-ui';
import { HomeLayout, Radii, Sizes, Typography } from '@/constants/theme';
import type { FarmDiscoveryData } from '@/hooks/use-farm-discovery';
import type { HomeData } from '@/hooks/use-role-home-data';
import { useTheme } from '@/hooks/use-theme';
import { filterFarms } from '@/utils/farm-discovery';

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

export function FarmDiscoveryView({ name, state, onRefetch, onHome, onVolunteer, onWallet, onOpenFarm }: FarmDiscoveryViewProps) {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<Mode>('list');
  const farms = useMemo(() => (state.status === 'ready' ? state.data.farms : []), [state]);
  const shown = useMemo(() => filterFarms(farms, query), [farms, query]);
  const ready = state.status === 'ready';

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
      <EmptyState title="No farms found" message="No farms match your search. Try another name or city." action="Clear search" onAction={() => setQuery('')} />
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

  // TODO(design): the frames show the pill in every state; it's disabled when
  // there are no farms to put on a map.
  const toggleEnabled = ready && shown.length > 0;
  const toggle = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={mode === 'list' ? 'Show farm map' : 'Show farm list'}
      accessibilityState={{ disabled: !toggleEnabled }}
      disabled={!toggleEnabled}
      onPress={() => setMode(mode === 'list' ? 'map' : 'list')}
      style={[styles.pill, { backgroundColor: theme.accent }, !toggleEnabled && styles.disabled]}
    >
      <View style={styles.pillIcon}>{mode === 'list' ? <FarmMapIcon /> : <FarmListIcon />}</View>
      <Text style={[Typography.homeSmall, { color: theme.forest }]}>{mode === 'list' ? 'Map' : 'List'}</Text>
    </Pressable>
  );

  return (
    <HomeShell variant="community" name={name} pageTitle="Discover farms" nav={nav} aboveNav={toggle}>
      {ready && state.sample && <HomeSampleLabel />}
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
      {body}
    </HomeShell>
  );
}

/** The Playful empty state (ui-spec §3.11): leaf emblem, title, message, and a Lime button. */
function EmptyState({ title, message, action, onAction }: { title: string; message: string; action: string; onAction: () => void }) {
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
