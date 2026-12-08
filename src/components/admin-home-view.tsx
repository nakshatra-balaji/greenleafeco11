// Administrator home (Figma admin-home). Presentation only; data comes from
// admin-home.tsx through use-role-home-data.ts. Recent activity is live from
// the audit log, and the farm approval queue is live.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { adminHomeNav } from '@/components/admin-home-nav';
import { ArrowRightIcon } from '@/components/icons';
import {
  HomeActionButton,
  HomeDataState,
  HomeMutedText,
  HomeSectionTitle,
  HomeShell,
  HomeTextLink,
} from '@/components/role-home-ui';
import { WgAttentionClockIcon, WgChevronRightIcon } from '@/components/wundergrow-icons';
import { EVIDENCE_WAITING_DAYS } from '@/constants/role-home';
import { HomeLayout, Sizes, Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
import type { FarmApprovalQueue } from '@/hooks/use-farms-awaiting-approval';
import type { AdminHomeData, HomeData, RecentActivityItem } from '@/hooks/use-role-home-data';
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
  onOpenMore?: () => void;
  /** Opens the Users tab filtered to Invited, from the "invites not accepted" row. */
  onOpenInvites?: () => void;
}

export function AdminHomeView({ name, state, recentActivity, farmApproval, onInviteUser, onManageCriteria, onOpenAuditLog, onOpenUsers, onOpenMore, onOpenInvites }: AdminHomeViewProps) {
  const nav = adminHomeNav({ onUsers: onOpenUsers, onCriteria: onManageCriteria, onAuditLog: onOpenAuditLog, onMore: onOpenMore });

  return (
    // Figma admin-home has no app bar: the page opens on its "Dashboard" title.
    <HomeShell variant="staff" name={name} nav={nav} bare>
      <Text accessibilityRole="header" style={[WundergrowType.h2, { color: Wundergrow.forest }]}>Dashboard</Text>
      <HomeDataState
        variant="staff"
        state={state}
        unavailableMessage="Program metrics will appear here once reporting is connected."
      >
        {(data) => <Metrics data={data} />}
      </HomeDataState>

      {(farmApproval || state.status === 'ready') && (
        <NeedsAttention data={state.status === 'ready' ? state.data : undefined} farmApproval={farmApproval} onOpenInvites={onOpenInvites} />
      )}

      <View style={styles.actions}>
        <HomeActionButton variant="staff" label="Invite user" onPress={onInviteUser} />
        <HomeActionButton variant="staff" label="Manage criteria" tone="secondary" onPress={onManageCriteria} />
      </View>

      <View style={styles.activity}>
        {/* Not in the admin-home frame; kept with the guide's type. */}
        <HomeSectionTitle variant="staff">Recent activity</HomeSectionTitle>
        <RecentActivity state={recentActivity} />
        <HomeTextLink variant="staff" label="See audit log" onPress={onOpenAuditLog} />
      </View>
      {/* Pilot feedback stays hidden until it exists (plan, Later admin work). Sign out is on the More tab. */}
    </HomeShell>
  );
}

function Metrics({ data }: { data: AdminHomeData }) {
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
              accessibilityLabel={tile.value === null ? `${tile.label}, not connected yet` : `${formatCount(tile.value)} ${tile.label}`}
              style={[styles.tile, { backgroundColor: Wundergrow.white, borderColor: Wundergrow.mist }]}
            >
              {/* TODO(design): no frame for a figure that isn't connected; a dash. */}
              <Text style={[WundergrowType.h2, { color: Wundergrow.leaf }]}>{tile.value === null ? '—' : formatCount(tile.value)}</Text>
              <Text style={[WundergrowType.caption, { color: Wundergrow.darkGray }]}>{tile.label}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

function NeedsAttention({ data, farmApproval, onOpenInvites }: {
  data?: AdminHomeData;
  farmApproval?: AdminHomeViewProps['farmApproval'];
  onOpenInvites?: () => void;
}) {
  const items: { label: string; onPress?: () => void }[] = [];
  if (data && data.pendingInvites > 0) {
    items.push({ label: plural(data.pendingInvites, 'invite not accepted', 'invites not accepted'), onPress: onOpenInvites });
  }
  if (data && data.waitingEvidence > 0) {
    // There's no administrator list of submissions to open yet.
    items.push({ label: `${plural(data.waitingEvidence, 'evidence submission', 'evidence submissions')} waiting ${EVIDENCE_WAITING_DAYS}+ days` });
  }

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
      <HomeSectionTitle variant="staff">Needs attention</HomeSectionTitle>
      {items.length === 0 ? (
        <HomeMutedText variant="staff">Nothing needs attention.</HomeMutedText>
      ) : (
        items.map(({ label, onPress }) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled: !onPress }}
            disabled={!onPress}
            onPress={onPress}
            style={[styles.attention, { backgroundColor: Wundergrow.white, borderColor: Wundergrow.mist }]}
          >
            <WgAttentionClockIcon />
            <Text style={[WundergrowType.caption, styles.grow, { color: Wundergrow.darkGray }]}>{label}</Text>
            <WgChevronRightIcon />
          </Pressable>
        ))
      )}
    </View>
  );
}

function RecentActivity({ state }: { state: HomeData<RecentActivityItem[]> }) {
  if (state.status === 'loading') return <HomeMutedText variant="staff">Loading recent activity…</HomeMutedText>;
  if (state.status === 'error') return <HomeMutedText variant="staff">{`Recent activity couldn't be loaded. ${state.message}`}</HomeMutedText>;
  if (state.status === 'unavailable') return <HomeMutedText variant="staff">Recent activity will appear here.</HomeMutedText>;
  if (state.data.length === 0) return <HomeMutedText variant="staff">No activity in the last 30 days.</HomeMutedText>;
  return (
    <View style={styles.entries}>
      {state.data.map((event) => (
        <View key={event.id} style={styles.entry}>
          <View style={styles.arrow}>
            <ArrowRightIcon />
          </View>
          <Text style={[styles.grow, { color: Wundergrow.darkGray }]}>
            <Text style={WundergrowType.small}>{event.summary} · </Text>
            <Text style={WundergrowType.caption}>{formatActivityTime(event.occurredAt)}</Text>
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Figma admin-home: 8 between tiles and rows, tiles padded 14 by 12.
  metrics: { gap: HomeLayout.itemGap },
  metricRow: { flexDirection: 'row', gap: HomeLayout.itemGap },
  tile: {
    flex: 1,
    minWidth: 0,
    gap: HomeLayout.textGap,
    paddingHorizontal: HomeLayout.tilePaddingX,
    paddingVertical: WundergrowLayout.cardGap,
    borderWidth: Sizes.hairline,
    borderRadius: WundergrowLayout.cardRadius,
  },
  section: { gap: HomeLayout.itemGap },
  attention: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HomeLayout.rowGap,
    paddingHorizontal: HomeLayout.tilePaddingX,
    paddingVertical: HomeLayout.rowGap,
    borderWidth: Sizes.hairline,
    borderRadius: WundergrowLayout.cardRadius,
  },
  grow: { flex: 1, minWidth: 0 },
  actions: { gap: HomeLayout.itemGap },
  activity: { gap: HomeLayout.rowGap },
  entries: { gap: HomeLayout.entryGap },
  entry: { flexDirection: 'row', alignItems: 'flex-start', gap: HomeLayout.entryGap },
  arrow: { width: Sizes.homeIcon, height: Sizes.homeIcon },
});
