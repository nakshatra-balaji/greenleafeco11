// Administrator home (Figma admin-home). Presentation only; data comes from
// admin-home.tsx through use-role-home-data.ts. Recent activity is live from
// the audit log, and the farm approval queue is live.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { adminHomeNav } from '@/components/admin-home-nav';
import {
  ArrowRightIcon,
  ChevronLeftSmallIcon,
  ClockSmallIcon,
  PendingRingIcon,
} from '@/components/icons';
import {
  HomeActionButton,
  HomeDataState,
  HomeMutedText,
  HomeSectionTitle,
  HomeShell,
  HomeSignOut,
  HomeTextLink,
} from '@/components/role-home-ui';
import { EVIDENCE_WAITING_DAYS } from '@/constants/role-home';
import { HomeLayout, Radii, Sizes, Typography } from '@/constants/theme';
import type { FarmApprovalQueue } from '@/hooks/use-farms-awaiting-approval';
import type { AdminHomeData, HomeData, RecentActivityItem } from '@/hooks/use-role-home-data';
import { useTheme } from '@/hooks/use-theme';
import { formatActivityTime, formatCount } from '@/utils/home-format';

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

export interface AdminHomeViewProps {
  name: string;
  state: HomeData<AdminHomeData>;
  /** The newest audit events, from the audit log. */
  recentActivity: HomeData<RecentActivityItem[]>;
  farmApproval?: { queue: FarmApprovalQueue; onPress: () => void };
  onInviteUser: () => void;
  /** Undefined until each destination exists. */
  onManageCriteria?: () => void;
  onOpenAuditLog?: () => void;
  onOpenUsers?: () => void;
  signOut: { signingOut: boolean; error: string | null; onSignOut: () => void };
}

export function AdminHomeView({ name, state, recentActivity, farmApproval, onInviteUser, onManageCriteria, onOpenAuditLog, onOpenUsers, signOut }: AdminHomeViewProps) {
  const nav = adminHomeNav({ onUsers: onOpenUsers, onCriteria: onManageCriteria, onAuditLog: onOpenAuditLog });

  return (
    <HomeShell variant="staff" name={name} nav={nav}>
      <HomeDataState
        variant="staff"
        state={state}
        unavailableMessage="Program metrics will appear here once reporting is connected."
      >
        {(data) => <Metrics data={data} />}
      </HomeDataState>

      {(farmApproval || state.status === 'ready') && (
        <NeedsAttention data={state.status === 'ready' ? state.data : undefined} farmApproval={farmApproval} />
      )}

      <View style={styles.actions}>
        <HomeActionButton variant="staff" label="Invite user" onPress={onInviteUser} style={styles.action} />
        <HomeActionButton variant="staff" label="Manage criteria" tone="secondary" onPress={onManageCriteria} style={styles.action} />
      </View>

      <View style={styles.activity}>
        <HomeSectionTitle>Recent activity</HomeSectionTitle>
        <RecentActivity state={recentActivity} />
        <HomeTextLink label="See audit log" onPress={onOpenAuditLog} />
      </View>

      {state.status === 'ready' && <PilotFeedback average={state.data.feedbackAverage} />}

      <HomeSignOut {...signOut} />
    </HomeShell>
  );
}

function Metrics({ data }: { data: AdminHomeData }) {
  const theme = useTheme();
  const tiles = [
    { label: 'Farms', value: data.metrics.farms },
    { label: 'Pending evidence', value: data.metrics.pendingEvidence },
    { label: 'Badges issued', value: data.metrics.badgesIssued },
    { label: 'Tokens credited', value: data.metrics.tokensCredited },
  ];
  return (
    <View style={styles.metrics}>
      {[tiles.slice(0, 2), tiles.slice(2)].map((row) => (
        <View key={row[0].label} style={styles.metricRow}>
          {row.map((tile) => (
            <View
              key={tile.label}
              accessible
              accessibilityLabel={`${formatCount(tile.value)} ${tile.label}`}
              style={[styles.tile, { backgroundColor: theme.white, borderColor: theme.borderSubtle }]}
            >
              <Text style={[Typography.heading3, { color: theme.primary }]}>{formatCount(tile.value)}</Text>
              <Text style={[Typography.homeCaption, { color: theme.gray2 }]}>{tile.label}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

function NeedsAttention({ data, farmApproval }: {
  data?: AdminHomeData;
  farmApproval?: AdminHomeViewProps['farmApproval'];
}) {
  const theme = useTheme();
  const sampleLabels = [
    data && data.pendingInvites > 0 && plural(data.pendingInvites, 'invite not accepted', 'invites not accepted'),
    data && data.waitingEvidence > 0 &&
      `${plural(data.waitingEvidence, 'evidence submission', 'evidence submissions')} waiting ${EVIDENCE_WAITING_DAYS}+ days`,
  ].filter((item): item is string => !!item);
  const items: { label: string; onPress?: () => void }[] = sampleLabels.map(label => ({ label }));

  if (farmApproval) {
    const { queue, onPress } = farmApproval;
    let label = 'Loading farms awaiting approval…';
    if (queue.status === 'error') label = 'Farms awaiting approval · Tap to retry';
    if (queue.status === 'ready') {
      const count = queue.page.farms.length;
      label = queue.page.nextAfter
        ? `${formatCount(count)}+ farms awaiting approval`
        : plural(count, 'farm awaiting approval', 'farms awaiting approval');
    }
    items.unshift({ label, onPress });
  }

  return (
    <View style={styles.section}>
      <HomeSectionTitle>Needs attention</HomeSectionTitle>
      {items.length === 0 ? (
        <HomeMutedText>Nothing needs attention.</HomeMutedText>
      ) : (
        items.map(({ label, onPress }) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled: !onPress }}
            disabled={!onPress}
            onPress={onPress}
            style={[styles.attention, { backgroundColor: theme.white, borderColor: theme.borderSubtle }]}
          >
            <View style={styles.status}>
              <View style={styles.statusLayer}>
                <PendingRingIcon />
              </View>
              <View style={styles.statusLayer}>
                <ClockSmallIcon />
              </View>
            </View>
            <Text style={[Typography.homeSmall, styles.grow, { color: theme.forest }]}>{label}</Text>
            <View style={styles.smallChevron}>
              <ChevronLeftSmallIcon />
            </View>
          </Pressable>
        ))
      )}
    </View>
  );
}

function RecentActivity({ state }: { state: HomeData<RecentActivityItem[]> }) {
  const theme = useTheme();
  if (state.status === 'loading') return <HomeMutedText>Loading recent activity…</HomeMutedText>;
  if (state.status === 'error') return <HomeMutedText>{`Recent activity couldn't be loaded. ${state.message}`}</HomeMutedText>;
  if (state.status === 'unavailable') return <HomeMutedText>Recent activity will appear here.</HomeMutedText>;
  if (state.data.length === 0) return <HomeMutedText>No activity in the last 30 days.</HomeMutedText>;
  return (
    <View style={styles.entries}>
      {state.data.map((event) => (
        <View key={event.id} style={styles.entry}>
          <View style={styles.arrow}>
            <ArrowRightIcon />
          </View>
          <Text style={[styles.grow, { color: theme.gray2 }]}>
            <Text style={Typography.homeSmall}>{event.summary} · </Text>
            <Text style={Typography.monoCaption}>{formatActivityTime(event.occurredAt)}</Text>
          </Text>
        </View>
      ))}
    </View>
  );
}

function PilotFeedback({ average }: { average: number | null }) {
  const theme = useTheme();
  const value = average === null ? 'No responses yet' : `${average.toFixed(1)} / 5 avg.`;
  return (
    // TODO: the feedback detail screen isn't built yet.
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Pilot feedback, ${value}`}
      accessibilityState={{ disabled: true }}
      disabled
      style={[styles.feedback, { backgroundColor: theme.white, borderColor: theme.borderSubtle }]}
    >
      <Text style={[Typography.homeSmallBold, styles.grow, { color: theme.forest }]}>Pilot feedback</Text>
      <Text style={[Typography.homeSmall, { color: theme.primary }]}>{value}</Text>
      <View style={styles.smallChevron}>
        <ChevronLeftSmallIcon />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  metrics: { gap: HomeLayout.itemGap },
  metricRow: { flexDirection: 'row', gap: HomeLayout.itemGap },
  tile: {
    flex: 1,
    minWidth: 0,
    gap: HomeLayout.textGap,
    paddingHorizontal: HomeLayout.tilePaddingX,
    paddingVertical: HomeLayout.tilePaddingY,
    borderWidth: Sizes.hairline,
    borderRadius: Radii.homeStaff,
  },
  section: { gap: HomeLayout.itemGap },
  attention: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HomeLayout.rowGap,
    paddingHorizontal: HomeLayout.tilePaddingX,
    paddingVertical: HomeLayout.tilePaddingY,
    borderWidth: Sizes.hairline,
    borderRadius: Radii.homeStaff,
  },
  status: { width: Sizes.homeStatusIcon, height: Sizes.homeStatusIcon },
  statusLayer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1, minWidth: 0 },
  smallChevron: { width: Sizes.homeSmallChevron, height: Sizes.homeSmallChevron, transform: [{ rotate: '180deg' }] },
  actions: { flexDirection: 'row', gap: HomeLayout.itemGap },
  action: { flex: 1 },
  activity: { gap: HomeLayout.rowGap },
  entries: { gap: HomeLayout.entryGap },
  entry: { flexDirection: 'row', alignItems: 'flex-start', gap: HomeLayout.entryGap },
  arrow: { width: Sizes.homeIcon, height: Sizes.homeIcon },
  feedback: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HomeLayout.itemGap,
    padding: HomeLayout.tilePaddingX,
    borderWidth: Sizes.hairline,
    borderRadius: Radii.homeStaff,
  },
});
