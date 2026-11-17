// "Volunteer row" from the Figma community-farm-detail frame: the opportunity's
// title, date, and spots filled. Presentation only.

import { Pressable, StyleSheet, Text } from 'react-native';

import { HomeLayout, Radii, Typography } from '@/constants/theme';
import type { FarmVolunteerOpportunity } from '@/hooks/use-farm-detail';
import { useTheme } from '@/hooks/use-theme';

const shownDate = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const spokenDate = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** "Sat, Nov 21, 2026" for a YYYY-MM-DD date. */
export function formatOpportunityDate(date: string): string {
  return shownDate.format(new Date(`${date}T12:00:00Z`));
}

export interface FarmVolunteerRowProps {
  opportunity: FarmVolunteerOpportunity;
  /** Opens the opportunity. TODO(design): undefined until GLE-181 builds that page. */
  onOpen?: (opportunityId: string) => void;
}

export function FarmVolunteerRow({ opportunity, onOpen }: FarmVolunteerRowProps) {
  const theme = useTheme();
  const spots = `${opportunity.spotsFilled} of ${opportunity.spotsTotal} spots filled`;
  const spoken = spokenDate.format(new Date(`${opportunity.date}T12:00:00Z`));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${opportunity.title}, ${spoken}, ${spots}`}
      accessibilityState={{ disabled: !onOpen }}
      disabled={!onOpen}
      onPress={onOpen && (() => onOpen(opportunity.id))}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? theme.mist : theme.white }]}
    >
      <Text style={[Typography.homeTitle, { color: theme.forest }]}>{opportunity.title}</Text>
      <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>{formatOpportunityDate(opportunity.date)}</Text>
      <Text style={[Typography.homeSmall, { color: theme.forest }]}>{spots}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { gap: HomeLayout.itemGap, padding: HomeLayout.discoveryCardPadding, borderRadius: Radii.homeCommunity },
});
