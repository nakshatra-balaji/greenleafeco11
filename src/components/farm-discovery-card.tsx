// Farm card for farm discovery (Figma community-farms "Farm card": Default,
// Pressed, and Loading). Presentation only: the caller supplies the farm and
// what opening it does, so a later restyle or service doesn't touch both.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  ChevronLeftIcon,
  FarmStatLeafIcon,
  MedalCheck,
  MedalInset,
  MedalMedallion,
  MedalRibbons,
  NavVolunteerIcon,
} from '@/components/icons';
import { PracticeIcon, type PracticeIconName } from '@/components/practice-icon';
import { HomeLayout, Radii, Sizes, Typography } from '@/constants/theme';
import type { DiscoveryFarm, FarmPractice } from '@/hooks/use-farm-discovery';
import { useTheme } from '@/hooks/use-theme';
import { formatDistance, spokenDistance } from '@/utils/distance';
import { badgeWord, farmCardLabel, hiddenBadgeCount, MAX_MEDALS } from '@/utils/farm-discovery';

// TODO(design): the frame's medal symbols are four unnamed icons; the app uses its
// practice icons so each medal matches its badge.
const practiceIcons: Record<FarmPractice, PracticeIconName> = {
  'soil-health': 'soil',
  'cover-cropping': 'cover',
  'no-till': 'leaf',
  'water-care': 'water',
  biodiversity: 'flower',
  community: 'community',
};

/** An earned medal (ui-spec §3.6): Leaf medallion with ribbons, a white practice icon, and a Lime check. */
export function FarmMedal({ practice }: { practice: FarmPractice }) {
  const theme = useTheme();
  return (
    <View style={styles.medal}>
      <View style={styles.ribbons}>
        <MedalRibbons />
      </View>
      <View style={styles.medallion}>
        <MedalMedallion />
      </View>
      <View style={styles.inset}>
        <MedalInset />
      </View>
      <View style={styles.symbol}>
        <PracticeIcon name={practiceIcons[practice]} color={theme.white} size={Sizes.medalSymbol} />
      </View>
      <View style={[styles.seal, { backgroundColor: theme.accent, borderColor: theme.primary }]}>
        <View style={styles.check}>
          <MedalCheck />
        </View>
      </View>
    </View>
  );
}

export interface FarmDiscoveryCardProps {
  farm: DiscoveryFarm;
  /** Opens the farm's page. Undefined until that page is designed and built. */
  onOpen?: (farmId: string) => void;
  /** How far the farm is, with Near me on (farm map plan step 6); null when it has no point. */
  miles?: number | null;
}

export function FarmDiscoveryCard({ farm, onOpen, miles }: FarmDiscoveryCardProps) {
  const theme = useTheme();
  const medals = farm.badges.slice(0, MAX_MEDALS);
  const more = hiddenBadgeCount(farm);
  const distance = typeof miles === 'number' ? miles : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={distance === null ? farmCardLabel(farm) : `${farmCardLabel(farm)}, ${spokenDistance(distance)}`}
      accessibilityState={{ disabled: !onOpen }}
      disabled={!onOpen}
      onPress={onOpen && (() => onOpen(farm.id))}
      // Pressed: a Mist fill (Figma community-farms-pressed).
      style={({ pressed }) => [styles.card, { backgroundColor: pressed ? theme.mist : theme.white }]}
    >
      <View style={styles.identity}>
        <View style={styles.grow}>
          <Text style={[Typography.homeTitle, { color: theme.forest }]}>{farm.name}</Text>
          <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>
            {farm.city}, {farm.state}
            {distance !== null ? ` · ${formatDistance(distance)}` : ''}
          </Text>
        </View>
        {/* Kept so the card still looks tappable while the farm page isn't built. */}
        <View style={styles.chevron}>
          <ChevronLeftIcon />
        </View>
      </View>

      {/* Decorative: the badge count below says the same thing in words. */}
      <View style={styles.medals} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {medals.map((badge, index) => (
          <FarmMedal key={`${badge.practice}-${index}`} practice={badge.practice} />
        ))}
        {more > 0 && (
          <View style={[styles.more, { backgroundColor: theme.canvas }]}>
            <Text style={[Typography.homeCaption, { color: theme.forest }]}>+{more}</Text>
          </View>
        )}
      </View>

      <View style={styles.status}>
        {/* Stat pill (ui-spec §3.11): Lime fill, Forest text. */}
        <View style={[styles.stat, { backgroundColor: theme.accent }]}>
          <View style={styles.statIcon}>
            <FarmStatLeafIcon />
          </View>
          <Text style={[Typography.homeSmallBold, { color: theme.forest }]}>{farm.badgeCount}</Text>
          <Text style={[Typography.homeCaption, { color: theme.forest }]}>{badgeWord(farm.badgeCount)}</Text>
        </View>
        {farm.volunteersNeeded && (
          <View style={styles.volunteers}>
            <View style={styles.volunteerIcon}>
              <NavVolunteerIcon />
            </View>
            <Text style={[Typography.homeCaption, { color: theme.forest }]}>Volunteers needed</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

/** Loading skeleton (Figma community-farms-loading). */
export function FarmDiscoveryCardLoading() {
  const theme = useTheme();
  const bar = (width: number, height: number) => (
    <View style={[styles.skeleton, { width, height, backgroundColor: theme.mist }]} />
  );
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.card, { backgroundColor: theme.white }]}
    >
      {bar(Sizes.skeletonName, Sizes.skeletonNameHeight)}
      {bar(Sizes.skeletonLocation, Sizes.skeletonLocationHeight)}
      {bar(Sizes.skeletonMedals, Sizes.skeletonMedalsHeight)}
      {bar(Sizes.skeletonStat, Sizes.skeletonStatHeight)}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: HomeLayout.discoveryCardPadding,
    gap: HomeLayout.discoveryGap,
    borderRadius: Radii.homeCommunity,
  },
  identity: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.itemGap },
  grow: { flex: 1, minWidth: 0, gap: HomeLayout.textGap },
  chevron: { width: Sizes.homeChevron, height: Sizes.homeChevron, transform: [{ rotate: '180deg' }] },
  medals: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.itemGap },
  medal: { width: Sizes.medalWidth, height: Sizes.medalHeight },
  // Positions from the Figma "Earned medal" component (40 × 46).
  ribbons: { position: 'absolute', left: 8.3, top: 24.15, width: Sizes.medalRibbonWidth, height: Sizes.medalRibbonHeight },
  medallion: { position: 'absolute', left: 3.4, top: 0, width: Sizes.medalMedallion, height: Sizes.medalMedallion },
  inset: { position: 'absolute', left: 6.04, top: 2.64, width: Sizes.medalInset, height: Sizes.medalInset },
  symbol: { position: 'absolute', left: 11.7, top: 8.3, width: 16.6, height: 16.6, alignItems: 'center', justifyContent: 'center' },
  seal: {
    position: 'absolute',
    left: 15.47,
    top: 27.17,
    width: Sizes.medalSeal,
    height: Sizes.medalSeal,
    borderRadius: Radii.round,
    borderWidth: 0.4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: { width: Sizes.medalCheck, height: Sizes.medalCheck },
  more: { padding: HomeLayout.itemGap, borderRadius: Radii.round },
  status: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: HomeLayout.itemGap },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HomeLayout.statPillGap,
    minHeight: Sizes.statPillHeight,
    paddingHorizontal: HomeLayout.statPillPaddingX,
    borderRadius: Radii.round,
  },
  statIcon: { width: Sizes.fieldIcon, height: Sizes.fieldIcon },
  volunteers: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.textGap },
  volunteerIcon: { width: Sizes.homeIcon, height: Sizes.homeIcon },
  skeleton: { borderRadius: Radii.round },
});
