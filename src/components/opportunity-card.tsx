// An open volunteer opportunity on the Volunteer tab (Figma "Opportunity card":
// Default, Full, Pressed, Loading; GLE-181). Presentation only.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ChevronLeftIcon } from '@/components/icons';
import { SkeletonBar } from '@/components/volunteer-ui';
import { Radii, Sizes, Typography } from '@/constants/theme';
import { VolunteerLayout } from '@/constants/volunteer-layout';
import type { OpportunityItem } from '@/hooks/use-volunteer';
import { useTheme } from '@/hooks/use-theme';
import { cardSchedule, farmLine, isFull, opportunityCardLabel, spotsLeft } from '@/utils/volunteer';

/**
 * One label reads the whole card. A Full card can't be opened: it's disabled,
 * its text is muted, and a "Full" chip replaces the spots pill and chevron.
 */
export function OpportunityCard({ opportunity, onOpen }: { opportunity: OpportunityItem; onOpen?: (id: string) => void }) {
  const theme = useTheme();
  const full = isFull(opportunity);
  const disabled = full || !onOpen;
  const left = spotsLeft(opportunity);
  const strong = full ? theme.gray2 : theme.forest;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={opportunityCardLabel(opportunity)}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => onOpen?.(opportunity.id)}
      style={({ pressed }) => [styles.card, { backgroundColor: pressed ? theme.mist : theme.white }]}
    >
      <View style={styles.identity}>
        <View style={styles.text}>
          <Text style={[Typography.homeTitle, { color: strong }]}>{opportunity.title}</Text>
          <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>{farmLine(opportunity)}</Text>
        </View>
        {!full && (
          <View style={styles.chevron}>
            <ChevronLeftIcon />
          </View>
        )}
      </View>
      <Text style={[Typography.homeSmall, { color: full ? theme.gray2 : theme.forest }]}>{cardSchedule(opportunity)}</Text>
      {full ? (
        <View style={[styles.fullChip, { backgroundColor: theme.gray5 }]}>
          <Text style={[Typography.homeTitle, { color: theme.forest }]}>Full</Text>
        </View>
      ) : (
        <View style={[styles.spots, { backgroundColor: theme.accent }]}>
          <Text style={[Typography.heading5, { color: theme.forest }]}>{left}</Text>
          <Text style={[Typography.homeSmall, { color: theme.forest }]}>{left === 1 ? 'spot left' : 'spots left'}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** The loading frame's card: four Mist bars. */
export function OpportunityCardLoading() {
  const theme = useTheme();
  return (
    <View style={[styles.card, styles.loading, { backgroundColor: theme.white }]}>
      <SkeletonBar width={VolunteerLayout.skeletonTitle} height={VolunteerLayout.skeletonTitleHeight} />
      <SkeletonBar width={VolunteerLayout.skeletonFarm} height={VolunteerLayout.skeletonFarmHeight} />
      <SkeletonBar width={VolunteerLayout.skeletonDate} height={VolunteerLayout.skeletonDateHeight} />
      <SkeletonBar width={VolunteerLayout.skeletonSpots} height={VolunteerLayout.skeletonSpotsHeight} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: VolunteerLayout.cardPadding, gap: VolunteerLayout.cardGap, borderRadius: Radii.homeCommunity },
  loading: { minHeight: VolunteerLayout.skeletonCardMinHeight },
  identity: { flexDirection: 'row', alignItems: 'center', gap: VolunteerLayout.cardGap },
  text: { flex: 1, minWidth: 0, gap: VolunteerLayout.textGap },
  chevron: { width: Sizes.homeChevron, height: Sizes.homeChevron, transform: [{ rotate: '180deg' }] },
  spots: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: VolunteerLayout.textGap,
    paddingHorizontal: VolunteerLayout.spotsPillPaddingX,
    paddingVertical: VolunteerLayout.spotsPillPaddingY,
    borderRadius: Radii.round,
  },
  fullChip: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    height: VolunteerLayout.fullChipHeight,
    paddingHorizontal: VolunteerLayout.fullChipPaddingX,
    borderRadius: Radii.round,
  },
});
