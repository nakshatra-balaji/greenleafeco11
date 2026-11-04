// Reviewer home (Figma reviewer-home). Presentation only; data comes from
// reviewer-home.tsx through use-role-home-data.ts.

import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { NavCriteriaAwardIcon, NavHistoryIcon, NavHomeIcon, NavProfileIcon } from '@/components/icons';
import {
  HomeActionButton,
  HomeCard,
  HomeDataState,
  HomeListRow,
  HomeMutedText,
  HomeSectionTitle,
  HomeShell,
  HomeSignOut,
  HomeTextLink,
} from '@/components/role-home-ui';
import { HomeLayout, Radii, Sizes, Typography } from '@/constants/theme';
import type { HomeData, ReviewerHomeData } from '@/hooks/use-role-home-data';
import { useTheme } from '@/hooks/use-theme';
import { formatLongDate, formatShortDate } from '@/utils/home-format';

const nav = [
  { label: 'Home', icon: <NavHomeIcon />, selected: true },
  { label: 'History', icon: <NavHistoryIcon /> },
  { label: 'Criteria', icon: <NavCriteriaAwardIcon /> },
  { label: 'Profile', icon: <NavProfileIcon /> },
];

const outcomeLabels = {
  approved: 'Approved',
  rejected: 'Rejected',
  requires_clarification: 'Clarification requested',
} as const;

type Tab = 'Queue' | 'History';

export interface ReviewerHomeViewProps {
  name: string;
  state: HomeData<ReviewerHomeData>;
  /** Undefined until evidence-review-detail exists. */
  onStartReview?: (submissionId: string) => void;
  /** Undefined until the read-only criteria screen exists. */
  onViewRubrics?: () => void;
  signOut: { signingOut: boolean; error: string | null; onSignOut: () => void };
}

export function ReviewerHomeView({ name, state, onStartReview, onViewRubrics, signOut }: ReviewerHomeViewProps) {
  return (
    <HomeShell variant="staff" name={name} nav={nav}>
      <HomeDataState
        variant="staff"
        state={state}
        unavailableMessage="Your review queue will appear here once evidence review is connected."
      >
        {(data) => <ReviewerContent data={data} onStartReview={onStartReview} onViewRubrics={onViewRubrics} />}
      </HomeDataState>
      {state.status !== 'ready' && <HomeTextLink label="View criteria rubrics" onPress={onViewRubrics} />}
      <HomeSignOut {...signOut} />
    </HomeShell>
  );
}

function ReviewerContent({
  data,
  onStartReview,
  onViewRubrics,
}: {
  data: ReviewerHomeData;
  onStartReview?: (id: string) => void;
  onViewRubrics?: () => void;
}) {
  const theme = useTheme();
  const [tab, setTab] = useState<Tab>('Queue');
  const [next, ...rest] = data.queue;
  const stats = [
    { label: 'pending', value: data.stats.pending },
    { label: 'awaiting farm', value: data.stats.awaitingFarm },
    { label: 'reviewed this week', value: data.stats.reviewedThisWeek },
  ];

  return (
    <>
      <HomeCard variant="staff" style={styles.stats}>
        {stats.map((stat, index) => (
          <View key={stat.label} style={styles.statGroup}>
            {index > 0 && <View style={[styles.divider, { backgroundColor: theme.borderSubtle }]} />}
            <View accessible accessibilityLabel={`${stat.value} ${stat.label}`} style={styles.stat}>
              <Text style={[Typography.heading3, { color: theme.primary }]}>{stat.value}</Text>
              <Text style={[Typography.homeCaption, styles.centered, { color: theme.gray2 }]}>{stat.label}</Text>
            </View>
          </View>
        ))}
      </HomeCard>

      <View style={styles.section}>
        <HomeSectionTitle>Next in queue</HomeSectionTitle>
        {next ? (
          <HomeCard variant="staff" style={styles.next}>
            <View style={styles.nextDetails}>
              <Text style={[Typography.homeTitle, { color: theme.forest }]}>{next.farmName}</Text>
              <Text style={[Typography.homeSmallBold, { color: theme.forest }]}>{next.criterionName}</Text>
              <Text style={[Typography.monoCaption, { color: theme.gray2 }]}>Submitted {formatLongDate(next.submittedAt)}</Text>
            </View>
            <HomeActionButton
              variant="staff"
              label="Start review"
              onPress={onStartReview && (() => onStartReview(next.id))}
            />
          </HomeCard>
        ) : (
          <HomeMutedText>No submissions are waiting for review.</HomeMutedText>
        )}
      </View>

      <View style={styles.section}>
        <View accessibilityRole="tablist" accessibilityLabel="Review lists" style={[styles.tabs, { backgroundColor: theme.mist, borderColor: theme.borderSubtle }]}>
          {(['Queue', 'History'] as const).map((label) => (
            <Pressable
              key={label}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === label }}
              onPress={() => setTab(label)}
              style={[styles.tab, { backgroundColor: tab === label ? theme.forest : theme.mist }]}
            >
              <Text style={[Typography.homeSmallBold, tab !== label && styles.medium, { color: tab === label ? theme.white : theme.forest }]}>
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
        {tab === 'Queue' &&
          (rest.length === 0 ? (
            <HomeMutedText>Nothing else in the queue.</HomeMutedText>
          ) : (
            rest.map((item) => (
              <HomeListRow
                key={item.id}
                variant="staff"
                tall
                title={item.farmName}
                subtitle={`${item.criterionName} · ${formatShortDate(item.submittedAt)}`}
              />
            ))
          ))}
        {tab === 'History' &&
          (data.history.length === 0 ? (
            <HomeMutedText>You haven&apos;t reviewed any submissions yet.</HomeMutedText>
          ) : (
            data.history.map((item) => (
              <HomeListRow
                key={item.id}
                variant="staff"
                tall
                title={item.farmName}
                subtitle={`${item.criterionName} · ${outcomeLabels[item.outcome]} · ${formatShortDate(item.decidedAt)}`}
              />
            ))
          ))}
        <HomeTextLink label="View criteria rubrics" onPress={onViewRubrics} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', alignItems: 'center' },
  statGroup: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  stat: { flex: 1, minWidth: 0, alignItems: 'center', gap: HomeLayout.textGap, paddingHorizontal: HomeLayout.itemGap, paddingVertical: HomeLayout.rowPadding },
  divider: { width: Sizes.hairline, height: Sizes.homeDivider },
  centered: { textAlign: 'center' },
  section: { gap: HomeLayout.cardPadding },
  next: { padding: HomeLayout.rowPadding, gap: HomeLayout.rowPadding },
  nextDetails: { gap: HomeLayout.textGap },
  tabs: { flexDirection: 'row', borderRadius: Radii.homeStaff, borderBottomWidth: Sizes.hairline },
  tab: { flex: 1, alignItems: 'center', paddingVertical: HomeLayout.cardPadding, borderRadius: Radii.homeStaff },
  medium: { fontWeight: '500' },
});
