// Reviewer queue card and status chips (Figma reviewer-home "Queue card").
// Presentation only: the caller supplies the item and what opening it does.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ChevronLeftIcon, ClockSmallIcon, QueueLockIcon, QueueRefreshIcon } from '@/components/icons';
import { ReviewerLayout } from '@/constants/reviewer-layout';
import { HomeLayout, MobileLayout, Radii, ReviewerTypography, Sizes, Typography } from '@/constants/theme';
import type { ReviewQueueItem } from '@/hooks/use-role-home-data';
import { useTheme } from '@/hooks/use-theme';
import { formatShortDate } from '@/utils/home-format';

export type QueueCardStatus = 'awaiting' | 'resubmitted' | 'held_by_other' | 'held_by_me';

export function queueCardStatus(item: ReviewQueueItem): QueueCardStatus {
  if (item.heldBy) return item.heldBy.self ? 'held_by_me' : 'held_by_other';
  return item.resubmitted ? 'resubmitted' : 'awaiting';
}

const chipLabels = { awaiting: 'Awaiting review', resubmitted: 'Resubmitted' } as const;

/** Status chip (ui-spec §3.11): plain language with an icon, never color alone. */
export function QueueStatusChip({ status }: { status: keyof typeof chipLabels }) {
  const theme = useTheme();
  const resubmitted = status === 'resubmitted';
  return (
    <View
      accessible
      accessibilityLabel={`Status: ${chipLabels[status]}`}
      style={[
        styles.chip,
        resubmitted
          ? { backgroundColor: theme.white, borderColor: theme.info, borderWidth: Sizes.hairline }
          : { backgroundColor: theme.reviewerCanvas },
      ]}
    >
      <View style={styles.chipIcon}>{resubmitted ? <QueueRefreshIcon /> : <ClockSmallIcon />}</View>
      <Text style={[ReviewerTypography.caption, { color: theme.reviewerForest }]}>{chipLabels[status]}</Text>
    </View>
  );
}

function statusText(item: ReviewQueueItem, status: QueueCardStatus) {
  switch (status) {
    case 'held_by_other':
      return `In review by ${item.heldBy?.name}. Another reviewer has this submission.`;
    case 'held_by_me':
      return 'In review by you. Continue.';
    default:
      return chipLabels[status];
  }
}

export interface ReviewQueueCardProps {
  item: ReviewQueueItem;
  /** Opens the submission (plan step 4.6). Undefined until that screen exists. */
  onOpen?: (submissionId: string) => void;
}

export function ReviewQueueCard({ item, onOpen }: ReviewQueueCardProps) {
  const theme = useTheme();
  const status = queueCardStatus(item);
  const heldByOther = status === 'held_by_other';
  const heldByMe = status === 'held_by_me';
  // A submission another reviewer holds can't be opened (plan Decisions: the
  // review locks it to them). TODO(design): what that reviewer sees isn't designed.
  const disabled = heldByOther || !onOpen;
  const submitted = formatShortDate(item.submittedAt);
  const location = `${item.farmCity}, ${item.farmState}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.farmName}, ${location}. ${item.criterionName}, submitted ${submitted}. ${statusText(item, status)}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onOpen && (() => onOpen(item.id))}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: heldByOther ? theme.reviewerCanvas : theme.white,
          borderColor: theme.reviewerBorder,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.farm}>
          <Text style={[ReviewerTypography.smallSemibold, { color: theme.reviewerForest }]}>{item.farmName}</Text>
          <Text style={[ReviewerTypography.caption, { color: theme.reviewerMuted }]}>{location}</Text>
        </View>
        {heldByOther ? (
          <View style={styles.trailingIcon}>
            <QueueLockIcon />
          </View>
        ) : (
          <View style={styles.trailing}>
            {/* TODO(design): the "held by me" card isn't in the frames. */}
            {heldByMe && <Text style={[ReviewerTypography.smallSemibold, { color: theme.reviewerForest }]}>Continue</Text>}
            <View style={styles.chevron}>
              <ChevronLeftIcon />
            </View>
          </View>
        )}
      </View>
      <View style={styles.meta}>
        <View style={styles.criterionRow}>
          <Text style={[ReviewerTypography.caption, { color: theme.reviewerMuted }]}>{item.criterionName}</Text>
          <Text style={[Typography.monoCaption, { color: theme.gray2 }]}>· Submitted {submitted}</Text>
        </View>
        {(status === 'awaiting' || status === 'resubmitted') && <QueueStatusChip status={status} />}
      </View>
      {/* TODO(design): "In review by {name}" is not final in the frames. */}
      {heldByOther && <Text style={[ReviewerTypography.caption, { color: theme.reviewerMuted }]}>In review by {item.heldBy?.name}</Text>}
      {heldByMe && <Text style={[ReviewerTypography.caption, { color: theme.reviewerMuted }]}>In review by you</Text>}
    </Pressable>
  );
}

/** A card-sized placeholder while the queue loads. Plain text, no skeleton (ui-spec §8). */
export function ReviewQueueCardLoading() {
  const theme = useTheme();
  return (
    <View
      accessibilityLabel="Loading review queue"
      accessibilityState={{ busy: true }}
      style={[styles.card, { backgroundColor: theme.white, borderColor: theme.reviewerBorder }]}
    >
      <Text accessibilityLiveRegion="polite" style={[ReviewerTypography.small, { color: theme.reviewerMuted }]}>
        Loading…
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: Sizes.hairline,
    borderRadius: ReviewerLayout.cardRadius,
    padding: ReviewerLayout.cardPadding,
    gap: HomeLayout.queueCardGap,
    minHeight: MobileLayout.minTouchTarget,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.itemGap },
  farm: { flex: 1, minWidth: 0, gap: HomeLayout.textGap },
  trailing: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.textGap },
  trailingIcon: { width: Sizes.homeChevron, height: Sizes.homeChevron, alignItems: 'center', justifyContent: 'center' },
  chevron: { width: Sizes.homeChevron, height: Sizes.homeChevron, transform: [{ rotate: '180deg' }] },
  meta: { gap: HomeLayout.queueCardGap, alignItems: 'flex-start' },
  criterionRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: HomeLayout.textGap },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HomeLayout.itemGap,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.round,
  },
  chipIcon: { width: Sizes.queueChipIcon, height: Sizes.queueChipIcon, alignItems: 'center', justifyContent: 'center' },
});
