import { SHOW_SAMPLE_HOME_DATA } from '@/constants/role-home';
import { Colors } from '@/constants/theme';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ErrorBanner } from '@/components/error-banner';
import { formatDate } from '@/components/evidence-ui';
import { Card, FarmButton, ui } from '@/components/farm-dashboard-ui';
import { PracticeIcon, ProgressRing, type PracticeIconName } from '@/components/practice-icon';
import type { Loadable } from '@/hooks/use-farm-evidence';
import type { BadgeProgress } from '@/services/badge-service';

/** One badge card, from the farm's records or from the sample. */
interface BadgeCard {
  key: string;
  name: string;
  icon: PracticeIconName;
  /** The line under the name. */
  caption: string;
  earned: boolean;
  /** Approved criteria, of the badge's criteria. */
  count: number;
  total: number;
  /** Shown beside the progress, such as when the badge expired. */
  note?: string;
  label: string;
  /** Left out when there's nothing to open. */
  onPress?: () => void;
  /** Set when evidence for the badge is waiting for review. */
  onCheckStatus?: () => void;
}

const samplePractices: { id: string; name: string; icon: PracticeIconName; description: string; next: string; count: number; total: number }[] = [
  { id: 'soil-health', name: 'Soil Health', icon: 'soil', description: 'Healthy soil practices verified', next: 'Document your soil health practices.', count: 0, total: 3 },
  { id: 'cover-cropping', name: 'Cover Cropping', icon: 'cover', description: 'Cover crops established', next: 'Document your cover crops.', count: 0, total: 3 },
  { id: 'no-till', name: 'No-Till', icon: 'leaf', description: 'Reduced soil disturbance', next: 'Document reduced soil disturbance.', count: 0, total: 3 },
  { id: 'water-care', name: 'Water Care', icon: 'water', description: '', next: 'Add your irrigation practice statement.', count: 2, total: 3 },
  { id: 'biodiversity', name: 'Biodiversity', icon: 'flower', description: '', next: 'Document a pollinator habitat.', count: 1, total: 3 },
  { id: 'community', name: 'Community', icon: 'community', description: '', next: 'Confirm your first volunteer activity.', count: 0, total: 2 },
];
const SAMPLE_EARNED = 3;

/**
 * The Badges tab (badges plan step 3.1): the farm's progress toward each
 * badge type, from `getMyBadgeProgress()`. An earned badge opens its
 * verification result, and an upcoming one opens its page, where the farm
 * submits evidence for its criteria. The labeled sample shows the designed
 * states with made-up records.
 */
export function FarmBadges({ state, onRetry }: { state: Loadable<BadgeProgress[]>; onRetry: () => void }) {
  const router = useRouter();
  const [example, setExample] = useState(false);

  function sampleCards(): BadgeCard[] {
    return samplePractices.map((item, index) => index < SAMPLE_EARNED
      ? {
          key: item.id, name: item.name, icon: item.icon, caption: item.description, earned: true, count: item.total, total: item.total,
          label: `View valid badge for ${item.name}`,
          onPress: () => router.push({ pathname: '/verify-badge', params: { preview: 'valid', practice: item.id, audience: 'farm', source: 'earned' } }),
        }
      : {
          key: item.id, name: item.name, icon: item.icon, caption: item.next, earned: false, count: item.count, total: item.total,
          label: `View criteria for ${item.name}`,
          onPress: () => router.push({ pathname: '/submit-evidence', params: { practice: item.id, sampleProgress: 'true' } }),
          onCheckStatus: item.count > 0 ? () => router.push({ pathname: '/submit-evidence', params: { preview: 'submitted', practice: item.id } }) : undefined,
        });
  }

  function farmCards(progress: BadgeProgress[]): BadgeCard[] {
    return progress.map((item) => {
      const { badgeType, badge } = item;
      const openBadge = () => router.push({ pathname: '/submit-evidence', params: { badge: badgeType.id } });
      const base = { key: badgeType.id, name: badgeType.name, icon: badgeType.icon, count: item.approvedCount, total: item.totalCount };
      // An earned card opens the badge's verification result, which links
      // back to the badge's page.
      if (item.earned && badge) {
        return {
          ...base, earned: true, caption: `Valid until ${formatDate(badge.expiresAt)}`, label: `View your ${badgeType.name} badge`,
          onPress: () => router.push({ pathname: '/verify-badge', params: { id: badge.publicId, audience: 'farm', source: 'earned', badge: badgeType.id } }),
        };
      }
      // TODO(design): a badge type with no criteria yet can't be earned, and
      // has no state in the Badges frame.
      if (item.totalCount === 0) {
        return { ...base, earned: false, caption: 'Criteria coming soon', label: `${badgeType.name}: criteria coming soon` };
      }
      const waiting = item.criteria.filter((criterion) => criterion.status === 'submitted');
      const onlyWaitingId = waiting.length === 1 ? waiting[0].submissionId : null;
      return {
        ...base,
        earned: false,
        caption: badgeType.description ?? '',
        // TODO(design): the Badges frame has no expired state.
        note: badge?.status === 'expired' ? `Expired ${formatDate(badge.expiresAt)}` : undefined,
        label: `View criteria for ${badgeType.name}`,
        onPress: openBadge,
        // One submission waiting opens it; several open the badge's page, which lists them.
        onCheckStatus: waiting.length === 0 ? undefined
          : onlyWaitingId
            ? () => router.push({ pathname: '/submit-evidence', params: { submission: onlyWaitingId } })
            : openBadge,
      };
    });
  }

  const cards = example ? sampleCards() : state.status === 'ready' ? farmCards(state.data) : null;
  const earned = cards?.filter((card) => card.earned) ?? [];
  const remaining = cards?.filter((card) => !card.earned) ?? [];

  return <>
    <Text accessibilityRole="header" style={ui.title}>Badges</Text>
    <View style={styles.summary}>
      <ProgressRing value={earned.length} total={Math.max(cards?.length ?? 0, 1)} />
      <View style={ui.grow}>
        <Text style={ui.heading}>{cards ? `${earned.length} of ${cards.length} badges earned` : 'Your badge progress'}</Text>
        <Text style={ui.muted}>Growing a healthier farm, one practice at a time.</Text>
      </View>
    </View>
    {/* TODO(design): the Badges frame has no loading or load-failure state. */}
    {!cards && state.status === 'loading' && <Card><Text accessibilityLiveRegion="polite" style={ui.body}>Loading your badges…</Text></Card>}
    {!cards && state.status === 'error' && <View style={styles.group}>
      <ErrorBanner message={state.message} />
      <FarmButton label="Try again" onPress={onRetry} />
    </View>}
    {cards && <>
      <View style={styles.group}>
        <View style={styles.section}><Text accessibilityRole="header" style={ui.heading}>Earned badges</Text><Text style={styles.verified}>Verified practices</Text></View>
        {earned.length === 0 && <Card><Text style={ui.muted}>No badges earned yet. A badge is issued once every one of its criteria is approved.</Text></Card>}
        <View style={styles.list}>{earned.map((card) => <Pressable key={card.key} accessibilityRole="button" accessibilityLabel={card.label} onPress={card.onPress} style={styles.earned}>
          <View style={styles.earnedIcon}><PracticeIcon name={card.icon} color="white" size={22} /></View>
          <View style={ui.grow}><Text style={styles.name}>{card.name}</Text><Text style={styles.caption}>{card.caption}</Text></View>
          <View style={styles.check}><PracticeIcon name="check" color="white" size={18} /></View>
        </Pressable>)}</View>
      </View>
      {remaining.length > 0 && <View style={styles.group}>
        <View style={styles.section}><Text accessibilityRole="header" style={ui.heading}>Keep growing</Text><Text style={ui.muted}>{remaining.length} to unlock</Text></View>
        <View style={styles.list}>{remaining.map((card) => <View key={card.key} style={[styles.practice, !card.onPress && styles.unavailable]}>
          <Pressable accessibilityRole="button" accessibilityLabel={card.label} accessibilityState={{ disabled: !card.onPress }} disabled={!card.onPress} onPress={card.onPress} style={styles.practiceContent}>
            <View style={styles.row}>
              <View style={styles.pendingIcon}><PracticeIcon name={card.icon} color={card.onPress ? Colors.light.primary : Colors.light.gray3} size={22} /></View>
              <View style={ui.grow}><Text style={styles.name}>{card.name}</Text><Text style={styles.caption}>{card.caption}</Text></View>
              {card.onPress && <Text style={styles.chevron}>›</Text>}
            </View>
            {card.total > 0 && <View style={styles.row}>
              <View style={styles.track}><View style={[styles.fill, { width: `${card.count / card.total * 100}%` }]} /></View>
              <Text style={styles.caption}>{card.count} of {card.total} criteria approved</Text>
            </View>}
            {!!card.note && <Text style={styles.note}>{card.note}</Text>}
          </Pressable>
          {card.onCheckStatus && <Pressable accessibilityRole="button" accessibilityLabel={`Check submission status for ${card.name}`} onPress={card.onCheckStatus} style={styles.link}><Text style={ui.green}>Pending review · Check submission status →</Text></Pressable>}
        </View>)}</View>
      </View>}
    </>}
    <Text style={styles.caption}>New evidence is reviewed before badges update.</Text>
    {/* The labeled sample is a development preview, never shown to real farms. */}
    {SHOW_SAMPLE_HOME_DATA && <View style={styles.preview}>
      {example && <Text style={ui.muted}>Sample badge progress · not your farm’s records.</Text>}
      <Pressable accessibilityRole="button" onPress={() => setExample(!example)} style={styles.link}><Text style={ui.green}>{example ? 'Close sample' : 'Preview sample badges'}</Text></Pressable>
    </View>}

    <FarmButton label="Lookup existing badges" onPress={() => router.push({ pathname: '/verify-badge', params: { audience: 'farm' } })} />
  </>;
}
const styles = StyleSheet.create({
  group: { gap: 10 },
  caption: { ...ui.muted, fontSize: 12, lineHeight: 18 },
  note: { ...ui.muted, fontSize: 12, lineHeight: 18, color: Colors.light.warningText },
  verified: { ...ui.green, fontSize: 12, fontWeight: '400' },
  preview: { gap: 4 }, link: { minHeight: 48, justifyContent: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 18, padding: 16, borderWidth: 1, borderColor: Colors.light.accent, backgroundColor: Colors.light.accent, borderRadius: 24 },
  section: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 6 },
  list: { gap: 10 }, row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  earned: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, minHeight: 64, borderWidth: 1, borderColor: Colors.light.primary, borderRadius: 24, backgroundColor: Colors.light.white },
  earnedIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.light.primary, alignItems: 'center', justifyContent: 'center' },
  name: { ...ui.cardTitle, marginBottom: 4 }, check: { backgroundColor: Colors.light.primary, borderRadius: 14, padding: 3 },
  practiceContent: { gap: 12 },
  practice: { borderWidth: 1, borderColor: Colors.light.gray5, backgroundColor: Colors.light.white, borderRadius: 24, padding: 14, gap: 12 },
  unavailable: { opacity: 0.6 },
  pendingIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.light.mist, alignItems: 'center', justifyContent: 'center' },
  chevron: { fontSize: 24, color: Colors.light.forest }, track: { flex: 1, height: 4, borderRadius: 4, backgroundColor: Colors.light.mist, overflow: 'hidden' }, fill: { height: '100%', borderRadius: 4, backgroundColor: Colors.light.primary },
});
