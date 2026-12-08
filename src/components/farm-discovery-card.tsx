// Farm card for farm discovery (Figma community-farms "Clover Creek Farm"
// card, December community design). Presentation only: the caller supplies the
// farm and what opening it does.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BadgeSeal } from '@/components/badge-seal';
import { CommunityPill } from '@/components/community-ui';
import { CommunityChevronRightIcon } from '@/components/icons';
import { CommunityColors, CommunityLayout, CommunityType } from '@/constants/community-theme';
import type { DiscoveryFarm } from '@/hooks/use-farm-discovery';
import { formatDistance, spokenDistance } from '@/utils/distance';
import { farmCardLabel, hiddenBadgeCount, MAX_MEDALS } from '@/utils/farm-discovery';

export interface FarmDiscoveryCardProps {
  farm: DiscoveryFarm;
  /** Opens the farm's page. */
  onOpen?: (farmId: string) => void;
  /** How far the farm is, with Near me on (farm map plan step 6); null when it has no point. */
  miles?: number | null;
}

export function FarmDiscoveryCard({ farm, onOpen, miles }: FarmDiscoveryCardProps) {
  const seals = farm.badges.slice(0, MAX_MEDALS);
  const more = hiddenBadgeCount(farm);
  const distance = typeof miles === 'number' ? miles : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={distance === null ? farmCardLabel(farm) : `${farmCardLabel(farm)}, ${spokenDistance(distance)}`}
      accessibilityState={{ disabled: !onOpen }}
      disabled={!onOpen}
      onPress={onOpen && (() => onOpen(farm.id))}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.identity}>
        <View style={styles.grow}>
          <Text style={[CommunityType.heading, styles.forest]}>{farm.name}</Text>
          <Text style={[CommunityType.body, styles.gray]}>
            {farm.city}, {farm.state}
            {distance !== null ? ` · ${formatDistance(distance)}` : ''}
          </Text>
        </View>
        {onOpen && <CommunityChevronRightIcon />}
      </View>

      {/* Decorative: the card's label gives the badge count in words. */}
      {seals.length > 0 && (
        <View style={styles.seals} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {seals.map((badge, index) => (
            <BadgeSeal key={`${badge.practice}-${index}`} practice={badge.practice} />
          ))}
          {more > 0 && (
            <View style={styles.more}>
              <Text style={[CommunityType.caption, styles.forest]}>+{more}</Text>
            </View>
          )}
        </View>
      )}

      {farm.volunteersNeeded && (
        <View style={styles.volunteers}>
          <CommunityPill label="Volunteers needed" />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: CommunityLayout.cardPadding,
    borderWidth: 1,
    borderColor: CommunityColors.mist,
    borderRadius: CommunityLayout.cardRadius,
    backgroundColor: CommunityColors.white,
  },
  pressed: { backgroundColor: CommunityColors.lightMist },
  identity: { flexDirection: 'row', alignItems: 'center', gap: CommunityLayout.listGap },
  grow: { flex: 1, minWidth: 0, gap: CommunityLayout.textGap },
  forest: { color: CommunityColors.forest },
  gray: { color: CommunityColors.darkGray },
  seals: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: CommunityLayout.sealGap,
    marginTop: CommunityLayout.farmSealsGap,
  },
  more: {
    minWidth: CommunityLayout.seal,
    height: CommunityLayout.seal,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: CommunityLayout.seal / 2,
    backgroundColor: CommunityColors.lightMist,
  },
  volunteers: { flexDirection: 'row', marginTop: CommunityLayout.farmPillGap },
});
