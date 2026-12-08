// "Badge Card" from the Figma community-farm-detail frame (December community
// design): the badge's seal, name, ID, and issue date, and a Verify button.
// Presentation only.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BadgeSeal } from '@/components/badge-seal';
import { CommunityColors, CommunityLayout, CommunityType } from '@/constants/community-theme';
import { MobileLayout } from '@/constants/theme';
import type { FarmDetailBadge } from '@/hooks/use-farm-detail';
import { formatLongDate } from '@/utils/home-format';

// The frame's Verify button is 42px tall; the hit area reaches 44px (ui-spec §5).
const VERIFY_HEIGHT = 42;
const VERIFY_HIT_SLOP = (MobileLayout.minTouchTarget - VERIFY_HEIGHT) / 2;

export interface FarmBadgeRowProps {
  badge: FarmDetailBadge;
  /** Opens Verify a badge for this badge. */
  onVerify?: (badgeId: string) => void;
}

export function FarmBadgeRow({ badge, onVerify }: FarmBadgeRowProps) {
  const issued = formatLongDate(badge.issuedAt);
  return (
    <View style={styles.card}>
      {/* The seal and facts read as one label; Verify stays its own control. */}
      <View accessible accessibilityLabel={`${badge.name}, badge ${badge.id}, issued ${issued}`} style={styles.summary}>
        {badge.practice && <BadgeSeal practice={badge.practice} />}
        <View style={styles.facts}>
          <Text style={[CommunityType.subheading, styles.forest]}>{badge.name}</Text>
          <Text style={[CommunityType.code, styles.gray]}>{badge.id}</Text>
          <Text style={[CommunityType.caption, styles.gray]}>Issued {issued}</Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Verify badge ${badge.id}`}
        accessibilityState={{ disabled: !onVerify }}
        disabled={!onVerify}
        onPress={onVerify && (() => onVerify(badge.id))}
        hitSlop={VERIFY_HIT_SLOP}
        style={({ pressed }) => [styles.verify, !onVerify && styles.verifyDisabled, pressed && styles.pressed]}
      >
        <Text style={[CommunityType.caption, onVerify ? styles.forest : styles.gray]}>Verify</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: CommunityLayout.sectionGap,
    padding: CommunityLayout.cardPadding,
    borderWidth: 1,
    borderColor: CommunityColors.mist,
    borderRadius: CommunityLayout.cardRadius,
    backgroundColor: CommunityColors.white,
  },
  summary: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: CommunityLayout.sectionGap },
  facts: { flex: 1, minWidth: 0, gap: CommunityLayout.listGap },
  forest: { color: CommunityColors.forest },
  gray: { color: CommunityColors.darkGray },
  verify: {
    height: VERIFY_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    borderWidth: 1,
    borderColor: CommunityColors.mist,
    borderRadius: 16,
    backgroundColor: CommunityColors.lime,
  },
  verifyDisabled: { backgroundColor: CommunityColors.lightMist },
  pressed: { opacity: 0.85 },
});
