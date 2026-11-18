// "Badge row" from the Figma community-farm-detail frame: an earned medal, the
// badge's practice, ID, and issue date, and a Verify button. Presentation only.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FarmMedal } from '@/components/farm-discovery-card';
import { HomeLayout, MobileLayout, Radii, Typography } from '@/constants/theme';
import type { FarmDetailBadge } from '@/hooks/use-farm-detail';
import { useTheme } from '@/hooks/use-theme';
import { formatLongDate } from '@/utils/home-format';

// The frame's Verify pill is 28px tall; the hit area reaches 44px (ui-spec §5).
const VERIFY_HIT_SLOP = (MobileLayout.minTouchTarget - 28) / 2;

export interface FarmBadgeRowProps {
  badge: FarmDetailBadge;
  /** Opens Verify a badge for this badge. */
  onVerify?: (badgeId: string) => void;
}

export function FarmBadgeRow({ badge, onVerify }: FarmBadgeRowProps) {
  const theme = useTheme();
  const issued = formatLongDate(badge.issuedAt);
  return (
    <View style={[styles.row, { backgroundColor: theme.white }]}>
      {/* The medal and facts read as one label; Verify stays its own control. */}
      <View accessible accessibilityLabel={`${badge.name}, badge ${badge.id}, issued ${issued}`} style={styles.summary}>
        {badge.practice && <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <FarmMedal practice={badge.practice} />
        </View>}
        <View style={styles.facts}>
          <Text style={[Typography.homeTitle, { color: theme.forest }]}>{badge.name}</Text>
          <Text style={[Typography.monoCaption, { color: theme.forest }]}>{badge.id}</Text>
          <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>Issued {issued}</Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Verify badge ${badge.id}`}
        accessibilityState={{ disabled: !onVerify }}
        disabled={!onVerify}
        onPress={onVerify && (() => onVerify(badge.id))}
        hitSlop={VERIFY_HIT_SLOP}
        style={[styles.verify, { backgroundColor: onVerify ? theme.accent : theme.gray5 }]}
      >
        <Text style={[Typography.homeSmall, { color: onVerify ? theme.forest : theme.gray3 }]}>Verify</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HomeLayout.discoveryGap,
    padding: HomeLayout.discoveryCardPadding,
    borderRadius: Radii.homeCommunity,
  },
  summary: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: HomeLayout.discoveryGap },
  facts: { flex: 1, minWidth: 0, gap: HomeLayout.itemGap },
  verify: {
    paddingHorizontal: HomeLayout.emptyPadding,
    paddingVertical: HomeLayout.textGap,
    borderRadius: Radii.panel,
  },
});
