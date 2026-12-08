import { SHOW_SAMPLE_HOME_DATA } from '@/constants/role-home';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { formatDate } from '@/components/evidence-ui';
import { Card, FarmButton, ui } from '@/components/farm-dashboard-ui';
import type { PracticeIconName } from '@/components/practice-icon';
import { WgChevronRightIcon } from '@/components/wundergrow-icons';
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
      <Text style={ui.muted}>{cards ? `${earned.length} of ${cards.length} badges earned` : 'Your badge progress'}</Text>
      <Text style={ui.body}>Growing a healthier farm, one practice at a time.</Text>
    </View>
    {/* TODO(design): the Badges frame has no loading or load-failure state. */}
    {!cards && state.status === 'loading' && <Card><Text accessibilityLiveRegion="polite" style={ui.body}>Loading your badges…</Text></Card>}
    {!cards && state.status === 'error' && <Card>
      <Text accessibilityRole="alert" style={ui.body}>{state.message}</Text>
      <FarmButton compact tone="outline" label="Try again" onPress={onRetry} />
    </Card>}
    {cards && <>
      <View style={styles.group}>
        <View style={styles.section}><Text accessibilityRole="header" style={ui.body}>Earned badges</Text><Text style={ui.muted}>Verified practices</Text></View>
        {earned.length === 0 && <Card><Text style={ui.muted}>No badges earned yet. A badge is issued once every one of its criteria is approved.</Text></Card>}
        <View style={styles.list}>{earned.map((card) => <Pressable key={card.key} accessibilityRole="button" accessibilityLabel={card.label} onPress={card.onPress} style={styles.earned}>
          <Text style={ui.body}>{card.name}</Text>
          {!!card.caption && <Text style={ui.body}>{card.caption}</Text>}
          <Text style={ui.body}>{card.count} of {card.total} criteria approved</Text>
        </Pressable>)}</View>
      </View>
      {remaining.length > 0 && <View style={styles.group}>
        <View style={styles.section}><Text accessibilityRole="header" style={ui.body}>Keep growing</Text><Text style={ui.muted}>{remaining.length} to unlock</Text></View>
        <View style={styles.list}>{remaining.map((card) => <View key={card.key} style={[styles.practice, !card.onPress && styles.unavailable]}>
          {/* The count sits under the card, as in the frame, but stays part of the button. */}
          <Pressable accessibilityRole="button" accessibilityLabel={card.label} accessibilityState={{ disabled: !card.onPress }} disabled={!card.onPress} onPress={card.onPress} style={styles.practice}>
            <View style={styles.practiceCard}>
              <View style={ui.grow}><Text style={ui.body}>{card.name}</Text>{!!card.caption && <Text style={ui.body}>{card.caption}</Text>}</View>
              {card.onPress && <WgChevronRightIcon />}
            </View>
            {card.total > 0 && <Text style={ui.muted}>{card.count} of {card.total} criteria approved</Text>}
            {!!card.note && <Text style={styles.note}>{card.note}</Text>}
          </Pressable>
          {card.onCheckStatus && <Pressable accessibilityRole="button" accessibilityLabel={`Check submission status for ${card.name}`} onPress={card.onCheckStatus} style={styles.link}><Text style={ui.green}>Pending review · Check submission status →</Text></Pressable>}
        </View>)}</View>
      </View>}
    </>}
    {/* The labeled sample is a development preview, never shown to real farms. */}
    {SHOW_SAMPLE_HOME_DATA && <View style={styles.preview}>
      {example && <Text style={ui.muted}>Sample badge progress · not your farm’s records.</Text>}
      <Pressable accessibilityRole="button" onPress={() => setExample(!example)} style={styles.link}><Text style={ui.green}>{example ? 'Close sample' : 'Preview sample badges'}</Text></Pressable>
    </View>}

    <Pressable accessibilityRole="button" style={styles.link} onPress={() => router.push({ pathname: '/verify-badge', params: { audience: 'farm' } })}><Text style={ui.body}>Verify a badge</Text></Pressable>
  </>;
}
const styles = StyleSheet.create({
  group: { gap: 12 },
  summary: { gap: 12 },
  // TODO(design): the frame has no expired note; it uses the caption in Dark gray.
  note: { ...ui.muted },
  preview: { gap: 4 }, link: { minHeight: 48, justifyContent: 'center' },
  section: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  list: { gap: 12 },
  earned: { gap: 12, minHeight: 48 },
  practice: { gap: 12 },
  practiceCard: { ...ui.card, flexDirection: 'row', alignItems: 'center' },
  unavailable: { opacity: 0.6 },
});
