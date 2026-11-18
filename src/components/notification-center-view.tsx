import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorBanner } from '@/components/error-banner';
import { NavHomeIcon } from '@/components/icons';
import { HomeActionButton, HomeCard, HomeMutedText, HomeSectionTitle, HomeShell, HomeTextLink } from '@/components/role-home-ui';
import { Radii, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { AppNotification } from '@/services/notification-service';
import { formatActivityTime } from '@/utils/home-format';

export type NotificationCenterState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; notifications: AppNotification[]; nextBefore: string | null };

const PREVIEW_NOTIFICATION_ID = '00000000-0000-0000-0000-000000000191';

function createPreviewNotification(): AppNotification {
  return {
    id: PREVIEW_NOTIFICATION_ID,
    opportunityId: '00000000-0000-0000-0000-000000000000',
    kind: 'volunteer_opportunity_changed',
    title: 'Volunteer opportunity changed',
    message: 'Green Valley Farm changed the schedule for “Saturday Harvest Help”. Review the latest details before you go.',
    changedFields: ['schedule'],
    createdAt: new Date().toISOString(),
    readAt: null,
  };
}

export function NotificationCenterView({ state, actionError, loadingMore, markingAll, onRetry, onBack, onRead, onMarkAll, onLoadMore }: {
  state: NotificationCenterState;
  actionError: string | null;
  loadingMore: boolean;
  markingAll: boolean;
  onRetry: () => void;
  onBack: () => void;
  onRead: (notification: AppNotification) => void;
  onMarkAll: () => void;
  onLoadMore: () => void;
}) {
  const theme = useTheme();
  const [preview, setPreview] = useState<AppNotification | null>(null);
  const notifications = useMemo(() => state.status !== 'ready' ? [] :
    state.notifications.length > 0 ? state.notifications : preview ? [preview] : [], [preview, state]);
  const unread = notifications.filter(item => !item.readAt).length;
  const nav = [{ label: 'Home', icon: <NavHomeIcon />, onPress: onBack }];

  function read(item: AppNotification) {
    if (item.id === PREVIEW_NOTIFICATION_ID) {
      setPreview(current => current ? { ...current, readAt: new Date().toISOString() } : current);
      return;
    }
    onRead(item);
  }

  function markAll() {
    if (state.status === 'ready' && state.notifications.length === 0 && preview) {
      setPreview(current => current ? { ...current, readAt: current.readAt ?? new Date().toISOString() } : current);
      return;
    }
    onMarkAll();
  }

  return <HomeShell variant="community" name="" pageTitle="Notifications" nav={nav} fixedHeader>
    <HomeTextLink label="‹ Home" onPress={onBack} />
    <View style={styles.headingRow}>
      <View style={styles.grow}>
        <HomeSectionTitle>Updates</HomeSectionTitle>
        <HomeMutedText>Changes to volunteer opportunities you joined appear here.</HomeMutedText>
      </View>
      {unread > 0 && <HomeActionButton variant="community" tone="secondary"
        label={markingAll ? 'Marking…' : 'Mark all read'} onPress={markingAll ? undefined : markAll} style={styles.markAll} />}
    </View>

    {actionError && <ErrorBanner message={actionError} />}
    {state.status === 'loading' ? <>
      <HomeMutedText>Loading notifications…</HomeMutedText>
      {[0, 1, 2].map(key => <HomeCard key={key} variant="community" style={styles.card}>
        <View accessible accessibilityLabel="Loading notification" accessibilityState={{ busy: true }}
          style={[styles.skeleton, { backgroundColor: theme.mist }]} />
      </HomeCard>)}
    </> : state.status === 'error' ? <>
      <ErrorBanner message={state.message} />
      <HomeActionButton variant="community" tone="secondary" label="Try again" onPress={onRetry} />
    </> : state.notifications.length === 0 && !preview ? <HomeCard variant="community" style={styles.empty}>
      <HomeSectionTitle>No notifications yet</HomeSectionTitle>
      <HomeMutedText>When a farm changes an opportunity you joined, its update will appear here.</HomeMutedText>
      <HomeActionButton variant="community" label="Show demo notification" onPress={() => setPreview(createPreviewNotification())} />
    </HomeCard> : <>
      {notifications.map(item => {
        const isUnread = !item.readAt;
        const isPreview = item.id === PREVIEW_NOTIFICATION_ID;
        return <Pressable key={item.id} accessibilityRole={isUnread ? 'button' : undefined}
          accessibilityLabel={`${isUnread ? 'Unread' : 'Read'} notification: ${item.title}`}
          onPress={isUnread ? () => read(item) : undefined}
          style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
          <HomeCard variant="community" style={[styles.card, isUnread && { borderColor: theme.primary, backgroundColor: theme.primaryTint }]}>
            {isPreview && <Text style={[Typography.homeCaption, styles.previewLabel, { color: theme.primary }]}>DEMO PREVIEW</Text>}
            <View style={styles.titleRow}>
              {isUnread && <View accessibilityLabel="Unread" style={[styles.dot, { backgroundColor: theme.primary }]} />}
              <Text style={[Typography.homeSmallBold, styles.grow, { color: theme.forest }]}>{item.title}</Text>
              <Text style={[Typography.homeCaption, { color: theme.gray3 }]}>{formatActivityTime(item.createdAt)}</Text>
            </View>
            <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>{item.message}</Text>
            <View style={styles.fields}>{item.changedFields.map(field => <View key={field}
              style={[styles.chip, { backgroundColor: theme.mist }]}><Text style={[Typography.homeCaption, { color: theme.forest }]}>{field}</Text></View>)}</View>
            {isUnread && <HomeMutedText>Tap to mark as read</HomeMutedText>}
          </HomeCard>
        </Pressable>;
      })}
      {state.nextBefore && <HomeActionButton variant="community" tone="secondary"
        label={loadingMore ? 'Loading…' : 'Load more'} onPress={loadingMore ? undefined : onLoadMore} />}
    </>}
  </HomeShell>;
}

const styles = StyleSheet.create({
  headingRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  grow: { flex: 1, minWidth: 0, gap: 4 },
  markAll: { width: 132 },
  card: { padding: 18, gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 9, height: 9, borderRadius: Radii.round },
  fields: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderRadius: Radii.round, paddingHorizontal: 10, paddingVertical: 5 },
  previewLabel: { fontWeight: '700', letterSpacing: 0.8 },
  skeleton: { height: 80, borderRadius: Radii.homeCommunity },
  empty: { minHeight: 220, padding: 28, justifyContent: 'center', alignItems: 'center', gap: 12 },
});
