// One of the member's signups at the top of the Volunteer tab (Figma "Current
// opportunity card": Signed up, Today, Completed; GLE-181). A member can hold
// several (decided 2026-11-18), so there's a card for each, headed "Your
// opportunity" rather than the frame's "Your current opportunity". Presentation only.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ChevronLeftIcon } from '@/components/icons';
import { VolunteerStatusChip } from '@/components/volunteer-ui';
import { Radii, Sizes, Typography } from '@/constants/theme';
import { VolunteerLayout } from '@/constants/volunteer-layout';
import type { CurrentOpportunity } from '@/hooks/use-volunteer';
import { useTheme } from '@/hooks/use-theme';
import { cardSchedule, currentCardLabel, farmLine } from '@/utils/volunteer';

export function CurrentOpportunityCard({ current, onOpen }: { current: CurrentOpportunity; onOpen?: () => void }) {
  const theme = useTheme();
  const { opportunity, status } = current;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={currentCardLabel(opportunity, status)}
      accessibilityState={{ disabled: !onOpen }}
      disabled={!onOpen}
      onPress={onOpen}
      style={({ pressed }) => [styles.card, { backgroundColor: pressed ? theme.white : theme.mist, borderColor: theme.forest }]}
    >
      <Text style={[Typography.homeSmall, { color: theme.forest }]}>Your opportunity</Text>
      <View style={styles.text}>
        <Text style={[Typography.homeTitle, { color: theme.forest }]}>{opportunity.title}</Text>
        <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>{farmLine(opportunity)}</Text>
      </View>
      <Text style={[Typography.homeSmall, { color: theme.forest }]}>{cardSchedule(opportunity)}</Text>
      <View style={[styles.statusRow, { borderColor: theme.forest }]}>
        <VolunteerStatusChip status={status} />
        <View style={styles.chevron}>
          <ChevronLeftIcon />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { padding: VolunteerLayout.currentCardPadding, gap: VolunteerLayout.cardGap, borderRadius: Radii.homeCommunity, borderWidth: Sizes.hairline },
  text: { gap: VolunteerLayout.textGap },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: VolunteerLayout.chipPaddingX,
    borderWidth: Sizes.hairline,
    borderRadius: Radii.round,
  },
  chevron: { width: Sizes.homeChevron, height: Sizes.homeChevron, transform: [{ rotate: '180deg' }] },
});
