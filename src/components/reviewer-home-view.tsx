// Reviewer home and queue (Figma reviewer-home, reviewer-home-empty,
// reviewer-home-filtered-empty, reviewer-home-error; plan step 4.5).
// Presentation only; data comes from reviewer-home.tsx through use-role-home-data.ts.

import { type ReactNode, useId, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import {
  FilterChevronDownIcon,
  FilterClearIcon,
  ChevronLeftIcon,
  CheckCircleFilledIcon,
  ReviewApproveIcon,
  QueueEmptyLeafIcon,
  QueueOfflineIcon,
  QueueSearchIcon,
} from '@/components/icons';
import { ReviewQueueCard, ReviewQueueCardLoading } from '@/components/review-queue-card';
import { ReviewQueueSheet } from '@/components/review-queue-sheet';
import {
  HomeActionButton,
  HomeCard,
  HomeMutedText,
  HomeSampleLabel,
  HomeShell,
} from '@/components/role-home-ui';
import { ReviewerLayout } from '@/constants/reviewer-layout';
import { HomeLayout, MobileLayout, Radii, ReviewerTypography, Sizes, Typography } from '@/constants/theme';
import type { HomeData, ReviewerHomeData } from '@/hooks/use-role-home-data';
import { useReviewerNav } from '@/hooks/use-reviewer-nav';
import { useTheme } from '@/hooks/use-theme';
import { formatShortDate } from '@/utils/home-format';
import { REVIEW_DECISIONS, type ReviewDecisionMode } from '@/utils/review-decision';
import {
  applyQueueFilters,
  DEFAULT_QUEUE_FILTERS,
  nextInQueue,
  QUEUE_SORT_LABELS,
  queueCountLabel,
  queueCriterionOptions,
  type QueueFilters,
  type QueueSort,
} from '@/utils/review-queue';

const outcomeLabels = {
  approved: 'Approved',
  rejected: 'Rejected',
  requires_clarification: 'Clarification requested',
} as const;

type Tab = 'Queue' | 'History';
const ALL_CRITERIA = 'all';

export interface ReviewerHomeViewProps {
  name: string;
  state: HomeData<ReviewerHomeData>;
  /** Loads the home again after an error. */
  onRetry?: () => void;
  /** Opens "Next in queue" in Review Submission (plan 4.6). */
  onStartReview?: (submissionId: string) => void;
  /** Opens a queue card in Review Submission (plan 4.6). */
  onOpenSubmission?: (submissionId: string) => void;
  /** Opens the read-only program reference. */
  onViewRubrics?: () => void;
  onOpenProfile?: () => void;
  initialTab?: Tab;
  /** The sample result of a decision screen (GLE-141); nothing was recorded. */
  result?: { mode: ReviewDecisionMode; farm: string } | null;
  onDismissResult?: () => void;
  /** An administrator has turned this reviewer's access off (plan entry 8.4): the home explains, in place of the queue. */
  accessOff?: boolean;
}

export function ReviewerHomeView({
  name,
  state,
  onRetry,
  onStartReview,
  onOpenSubmission,
  onViewRubrics,
  onOpenProfile,
  initialTab = 'Queue',
  result,
  onDismissResult,
  accessOff = false,
}: ReviewerHomeViewProps) {
  const theme = useTheme();
  const [tab, setTab] = useState<Tab>(initialTab);
  const nav = useReviewerNav('Home', { onHome: () => setTab('Queue'), onCriteria: onViewRubrics, onProfile: onOpenProfile });
  const [filters, setFilters] = useState<QueueFilters>(DEFAULT_QUEUE_FILTERS);
  const [sheet, setSheet] = useState<'criterion' | 'sort' | null>(null);

  const data = state.status === 'ready' ? state.data : null;
  const queue = useMemo(() => data?.queue ?? [], [data]);
  const criteria = useMemo(() => queueCriterionOptions(queue), [queue]);
  const shown = useMemo(() => applyQueueFilters(queue, filters), [queue, filters]);
  const next = useMemo(() => nextInQueue(queue), [queue]);
  // The chosen criterion's name is kept with the filter, so the chip still
  // names it if a reload leaves no submissions for that criterion.
  const [criterionName, setCriterionName] = useState<string | null>(null);
  const filtered = filters.criterionId !== null;
  const activeCriterion = filtered ? { name: criterionName ?? 'Criterion' } : undefined;
  const clearFilters = () => {
    setFilters(DEFAULT_QUEUE_FILTERS);
    setCriterionName(null);
  };

  const footer = <CriteriaReferenceLink onPress={onViewRubrics} />;

  // TODO(design): not in the frames (plan entry 8.5).
  if (accessOff) {
    return (
      <HomeShell variant="reviewer" name={name} nav={nav} fixedHeader account={onOpenProfile ? { onPress: onOpenProfile } : undefined}>
        <HomeCard variant="reviewer" style={styles.cardPadding}>
          <Text accessibilityRole="header" style={[ReviewerTypography.detailTitle, { color: theme.reviewerForest }]}>Reviewing turned off</Text>
          <Text style={[ReviewerTypography.body, { color: theme.reviewerMuted }]}>Reviewing access is turned off. Contact an administrator to restore it.</Text>
        </HomeCard>
        {footer}
      </HomeShell>
    );
  }

  if (state.status === 'unavailable') {
    return (
      <HomeShell variant="reviewer" name={name} nav={nav} fixedHeader account={onOpenProfile ? { onPress: onOpenProfile } : undefined}>
        <HomeCard variant="reviewer" style={styles.cardPadding}>
          <HomeMutedText>Your review queue will appear here once evidence review is connected.</HomeMutedText>
        </HomeCard>
        {footer}
      </HomeShell>
    );
  }

  // The empty and error frames show the toggle and filters without the stats or
  // "Next in queue"; loading follows the error layout (ui-spec §8).
  const showSummary = !!data && queue.length > 0;
  const controlsEnabled = !!data && queue.length > 0;
  const countLine =
    state.status === 'error'
      ? 'Queue unavailable'
      : state.status === 'loading'
        ? null
        : queueCountLabel(queue.length, shown.length, filtered);

  const above = (
    <>
      {state.status === 'ready' && state.sample && <HomeSampleLabel />}
      {showSummary && data && <Summary data={data} next={next} onStartReview={onStartReview} />}
    </>
  );

  const stickyHeader = (
    <>
      <ReviewTabs tab={tab} onChange={setTab} />
      {tab === 'Queue' && (
        <>
          <View style={styles.filterRow}>
            <FilterChip
              label={activeCriterion?.name ?? 'Criterion'}
              active={filtered}
              accessibilityLabel={activeCriterion ? `Criterion filter: ${activeCriterion.name}. Clear filter` : 'Filter by criterion'}
              disabled={!controlsEnabled}
              // TODO(design): the active chip shows ×, so tapping it clears the filter.
              onPress={filtered ? clearFilters : () => setSheet('criterion')}
            />
            <FilterChip
              label={`Sort · ${QUEUE_SORT_LABELS[filters.sort]}`}
              accessibilityLabel={`Sort: ${QUEUE_SORT_LABELS[filters.sort]}`}
              disabled={!controlsEnabled}
              onPress={() => setSheet('sort')}
            />
          </View>
          {countLine && <CountLine>{countLine}</CountLine>}
        </>
      )}
    </>
  );

  let body;
  if (state.status === 'loading') {
    body = <ReviewQueueCardLoading />;
  } else if (state.status === 'error') {
    body = <QueueError onRetry={onRetry} />;
  } else if (tab === 'History') {
    body = <History history={data?.history ?? []} />;
  } else if (queue.length === 0) {
    body = <QueueEmpty />;
  } else if (shown.length === 0) {
    body = <QueueFilteredEmpty onClear={clearFilters} />;
  } else {
    body = (
      <View style={styles.list}>
        {shown.map((item) => (
          <ReviewQueueCard key={item.id} item={item} onOpen={onOpenSubmission} />
        ))}
      </View>
    );
  }

  return (
    <HomeShell
      variant="reviewer"
      name={name}
      nav={nav}
      fixedHeader
      account={onOpenProfile ? { onPress: onOpenProfile } : undefined}
      sticky={{ above, header: stickyHeader }}
      toast={result ? <ResultToast result={result} onDismiss={onDismissResult} /> : undefined}
    >
      {body}
      {footer}
      <ReviewQueueSheet
        visible={sheet === 'criterion'}
        title="Filter by criterion"
        description="Show submissions for one criterion."
        options={[{ value: ALL_CRITERIA, label: 'All criteria' }, ...criteria.map((option) => ({ value: option.id, label: option.name }))]}
        selected={filters.criterionId ?? ALL_CRITERIA}
        onSelect={(value) => {
          const chosen = criteria.find((option) => option.id === value);
          setFilters((current) => ({ ...current, criterionId: chosen ? chosen.id : null }));
          setCriterionName(chosen?.name ?? null);
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
      <ReviewQueueSheet<QueueSort>
        visible={sheet === 'sort'}
        title="Sort queue"
        description="Order submissions by the date they were submitted."
        options={(['oldest', 'newest'] as const).map((value) => ({ value, label: QUEUE_SORT_LABELS[value] }))}
        selected={filters.sort}
        onSelect={(sort) => {
          setFilters((current) => ({ ...current, sort }));
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
    </HomeShell>
  );
}

function CriteriaReferenceLink({ onPress }: { onPress?: () => void }) {
  const theme = useTheme();
  return <Pressable accessibilityRole="link" accessibilityLabel="View criteria rubrics"
    accessibilityState={{ disabled: !onPress }} disabled={!onPress} onPress={onPress}
    style={({ pressed }) => [styles.criteriaLink, { backgroundColor: theme.white, borderColor: theme.reviewerBorder, opacity: pressed ? 0.8 : 1 }]}>
    <Text style={[ReviewerTypography.small, styles.grow, { color: theme.reviewerForest }]}>View criteria rubrics</Text>
    <View style={styles.linkChevron}><ChevronLeftIcon /></View>
  </Pressable>;
}

/**
 * The success toast after a decision (ui-spec §3.11, §8 "Success after an
 * action"). TODO(design): the copy and dismiss timing aren't designed.
 */
function ResultToast({ result, onDismiss }: { result: { mode: ReviewDecisionMode; farm: string }; onDismiss?: () => void }) {
  const theme = useTheme();
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.toast, { backgroundColor: theme.forest }]}>
      <View style={styles.toastIcon}>
        <ReviewApproveIcon />
      </View>
      <View style={styles.toastText}>
        <Text style={[Typography.homeSmallBold, { color: theme.white }]}>{REVIEW_DECISIONS[result.mode].resultTitle}</Text>
        <Text style={[Typography.homeCaption, { color: theme.white }]}>{result.farm} will see it on their dashboard.</Text>
      </View>
      {onDismiss && (
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={onDismiss} style={styles.toastDismiss}>
          <View style={styles.chipIcon}>
            <FilterClearIcon />
          </View>
        </Pressable>
      )}
    </View>
  );
}

function Summary({
  data,
  next,
  onStartReview,
}: {
  data: ReviewerHomeData;
  next: ReviewerHomeData['queue'][number] | undefined;
  onStartReview?: (id: string) => void;
}) {
  const theme = useTheme();
  // SVG paint-server IDs are document-global on web. A fixed ID can point at
  // stale definitions after leaving Home and navigating back, making the glow
  // disappear. Give each mounted summary its own stable ID instead.
  const gradientId = `reviewerStatsGlow${useId().replace(/:/g, '')}`;
  const stats = [
    { label: 'pending', value: data.stats.pending },
    { label: 'awaiting farm', value: data.stats.awaitingFarm },
    { label: 'reviewed this week', value: data.stats.reviewedThisWeek },
  ];
  return (
    <>
      <HomeCard variant="reviewer" style={styles.stats}>
        <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id={gradientId} cx="50%" cy="50%" rx="50%" ry="85%">
              <Stop offset="0" stopColor={theme.reviewerAccent} stopOpacity="1" />
              <Stop offset="1" stopColor={theme.reviewerCanvas} stopOpacity="1" />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${gradientId})`} />
        </Svg>
        {stats.map((stat, index) => (
          <View key={stat.label} style={styles.statGroup}>
            {index > 0 && <View style={[styles.divider, { backgroundColor: theme.reviewerBorder }]} />}
            <View accessible accessibilityLabel={`${stat.value} ${stat.label}`} style={styles.stat}>
              <Text style={[styles.statValue, { color: theme.reviewerForest }]}>{stat.value}</Text>
              <Text style={[ReviewerTypography.caption, styles.centered, { color: theme.reviewerMuted }]}>{stat.label}</Text>
            </View>
          </View>
        ))}
      </HomeCard>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={[ReviewerTypography.smallSemibold, { color: theme.reviewerForest }]}>Next in queue</Text>
        {next ? (
          <HomeCard variant="reviewer" style={styles.next}>
            <View style={styles.nextDetails}>
              <Text style={[ReviewerTypography.smallSemibold, { color: theme.reviewerForest }]}>{next.farmName}</Text>
              <Text style={[ReviewerTypography.caption, { color: theme.reviewerMuted }]}>{next.criterionName} · Submitted {formatShortDate(next.submittedAt)}</Text>
            </View>
            <HomeActionButton
              variant="reviewer"
              tone="primary"
              label="Start review"
              onPress={onStartReview && (() => onStartReview(next.id))}
            />
          </HomeCard>
        ) : (
          <HomeMutedText>No submissions are waiting for review.</HomeMutedText>
        )}
      </View>
    </>
  );
}

function ReviewTabs({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Review lists"
      style={styles.tabs}
    >
      {(['Queue', 'History'] as const).map((label) => (
        <Pressable
          key={label}
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === label }}
          onPress={() => onChange(label)}
          style={[styles.tab, { backgroundColor: tab === label ? theme.reviewerAccent : 'transparent' }]}
        >
          <Text style={[ReviewerTypography.caption, tab === label && styles.semibold, { color: theme.reviewerForest }]}>
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function FilterChip({
  label,
  accessibilityLabel,
  active = false,
  disabled,
  onPress,
}: {
  label: string;
  accessibilityLabel: string;
  active?: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      // The chip is 36px tall in the frames; the hit area reaches the 44px minimum (ui-spec §5).
      hitSlop={HomeLayout.textGap}
      style={[
        styles.chip,
        active
          ? { backgroundColor: theme.reviewerAccent, borderColor: theme.reviewerBorder, borderWidth: Sizes.hairline }
          : { backgroundColor: theme.white, borderColor: theme.reviewerBorder, borderWidth: Sizes.hairline },

      ]}
    >
      <Text style={[ReviewerTypography.caption, { color: theme.reviewerForest }]}>{label}</Text>
      <View style={styles.chipIcon}>{active ? <FilterClearIcon /> : <FilterChevronDownIcon />}</View>
    </Pressable>
  );
}

function CountLine({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <Text accessibilityLiveRegion="polite" style={[ReviewerTypography.caption, { color: theme.reviewerMuted }]}>
      {children}
    </Text>
  );
}

function History({ history }: { history: ReviewerHomeData['history'] }) {
  const theme = useTheme();
  if (history.length === 0) return <HomeMutedText>You haven&apos;t reviewed any submissions yet.</HomeMutedText>;
  return (
    <View style={styles.historySection}>
      <View style={styles.historyIntro}>
        <Text accessibilityRole="header" style={[ReviewerTypography.cardTitle, { color: theme.reviewerForest }]}>Past decisions</Text>
        <Text style={[ReviewerTypography.small, { color: theme.reviewerMuted }]}>Your past decisions, most recent first.</Text>
      </View>
      {history.map((item) => (
        <View key={item.id} style={[styles.historyCard, { backgroundColor: theme.white, borderColor: theme.reviewerBorder }]}>
          <Text style={[ReviewerTypography.body, { color: theme.reviewerForest }]}>{item.farmName}</Text>
          <Text style={[ReviewerTypography.small, { color: theme.reviewerMuted }]}>{`${item.criterionName} · ${formatShortDate(item.decidedAt)}`}</Text>
          <View style={[styles.historyChip, {
            backgroundColor: item.outcome === 'requires_clarification' ? theme.warningTint : theme.reviewerCanvas,
          }]}>
            {item.outcome === 'approved' && <View style={styles.historyIcon}><CheckCircleFilledIcon /></View>}
            <Text style={[ReviewerTypography.small, { color: theme.reviewerForest }]}>{outcomeLabels[item.outcome]}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function StateMessage({ icon, iconTone, title, message }: { icon: ReactNode; iconTone: 'mist' | 'canvas'; title: string; message: string }) {
  const theme = useTheme();
  return (
    <>
      <View style={[styles.emblem, { backgroundColor: iconTone === 'mist' ? theme.reviewerCanvas : theme.white }]}>
        <View style={styles.emblemIcon}>{icon}</View>
      </View>
      <Text accessibilityRole="header" style={[ReviewerTypography.cardTitle, styles.centered, { color: theme.reviewerForest }]}>
        {title}
      </Text>
      <Text style={[ReviewerTypography.small, styles.centered, { color: theme.reviewerMuted }]}>{message}</Text>
    </>
  );
}

function QueueEmpty() {
  return (
    <HomeCard variant="reviewer" style={styles.empty}>
      <StateMessage icon={<QueueEmptyLeafIcon />} iconTone="mist" title="All caught up" message="No submissions waiting. Check back soon." />
    </HomeCard>
  );
}

function QueueFilteredEmpty({ onClear }: { onClear: () => void }) {
  const theme = useTheme();
  return (
    <View style={styles.stateBlock}>
      <StateMessage icon={<QueueSearchIcon />} iconTone="mist" title="No matches" message="No submissions match your current filter." />
      <Pressable accessibilityRole="button" onPress={onClear} style={styles.textButton}>
        <Text style={[ReviewerTypography.smallSemibold, { color: theme.reviewerPrimary }]}>Clear filters</Text>
      </Pressable>
    </View>
  );
}

function QueueError({ onRetry }: { onRetry?: () => void }) {
  return (
    <HomeCard variant="reviewer" style={styles.errorCard}>
      <View accessibilityRole="alert" style={styles.stateBlock}>
        <StateMessage icon={<QueueOfflineIcon />} iconTone="canvas" title="Couldn't load queue" message="Check your connection and try again." />
        <HomeActionButton variant="reviewer" tone="primary" label="Retry" onPress={onRetry} style={styles.retry} />
      </View>
    </HomeCard>
  );
}

const styles = StyleSheet.create({
  cardPadding: { padding: ReviewerLayout.cardPadding },
  stats: { minHeight: 92, borderRadius: 24, flexDirection: 'row', alignItems: 'center', borderColor: '#97B67E' },
  statGroup: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  stat: { flex: 1, minWidth: 0, alignItems: 'center', gap: HomeLayout.textGap, paddingHorizontal: HomeLayout.itemGap, paddingVertical: 16 },
  statValue: { fontFamily: 'IBM Plex Mono', fontSize: 32, lineHeight: 40, fontWeight: '400' },
  divider: { width: Sizes.hairline, height: Sizes.homeDivider },
  centered: { textAlign: 'center' },
  section: { gap: ReviewerLayout.sectionGap },
  next: { padding: ReviewerLayout.cardPadding, gap: ReviewerLayout.sectionGap },
  nextDetails: { gap: HomeLayout.textGap },
  tabs: { flexDirection: 'row', borderRadius: Radii.round },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingVertical: HomeLayout.itemGap,
    borderRadius: Radii.round,
  },
  medium: { fontWeight: '500' },
  semibold: { fontFamily: 'Figtree_600SemiBold', fontWeight: '600' },
  grow: { flex: 1, minWidth: 0 },
  criteriaLink: { minHeight: 56, borderWidth: Sizes.hairline, borderRadius: Radii.round, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  linkChevron: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '180deg' }] },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: HomeLayout.itemGap },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HomeLayout.itemGap,
    paddingHorizontal: HomeLayout.chipPaddingX,
    paddingVertical: HomeLayout.chipPaddingY,
    borderRadius: Radii.round,
  },
  chipIcon: { width: Sizes.filterChipIcon, height: Sizes.filterChipIcon },
  list: { gap: HomeLayout.queueGap },
  historySection: { gap: 12 },
  historyIntro: { gap: 4, marginBottom: 4 },
  historyCard: { borderWidth: Sizes.hairline, borderRadius: ReviewerLayout.cardRadius, padding: 16, gap: 4 },
  historyChip: { alignSelf: 'flex-start', minHeight: 32, borderRadius: Radii.round, paddingHorizontal: 10, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 6 },
  historyIcon: { width: 24, height: 24 },
  empty: { alignItems: 'center', minHeight: 310, borderWidth: 0, padding: HomeLayout.emptyPadding, paddingTop: 24, gap: HomeLayout.emptyGap },
  errorCard: { padding: ReviewerLayout.cardPadding },
  stateBlock: { paddingTop: 20, alignItems: 'center', gap: HomeLayout.emptyGap },
  emblem: {
    width: Sizes.queueEmblem,
    height: Sizes.queueEmblem,
    borderRadius: Radii.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemIcon: { width: Sizes.queueEmblemIcon, height: Sizes.queueEmblemIcon, alignItems: 'center', justifyContent: 'center' },
  textButton: { minHeight: MobileLayout.minTouchTarget, minWidth: MobileLayout.minTouchTarget, justifyContent: 'center', alignItems: 'center' },
  retry: { alignSelf: 'stretch' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HomeLayout.queueGap,
    paddingLeft: HomeLayout.rowPadding,
    paddingVertical: HomeLayout.reviewBoxPadding,
    borderRadius: Radii.round,
  },
  toastIcon: { width: Sizes.reviewFileIcon, height: Sizes.reviewFileIcon },
  toastText: { flex: 1, minWidth: 0, gap: HomeLayout.textGap },
  toastDismiss: { width: MobileLayout.minTouchTarget, height: MobileLayout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
});
