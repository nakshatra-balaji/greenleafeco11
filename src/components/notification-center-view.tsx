// The community notification center, on the December community design's
// shell and cards. TODO(design): the community frames have no notifications
// screen; this follows the other detail pages.

import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  CommunityButton,
  CommunityCard,
  CommunityChip,
  CommunityLoading,
  CommunityMessageCard,
  CommunityMutedText,
  CommunityShell,
  communityNav,
} from '@/components/community-ui';
import { ErrorBanner } from '@/components/error-banner';
import { CommunityColors, CommunityLayout, CommunityType } from '@/constants/community-theme';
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

export function NotificationCenterView({ state, actionError, loadingMore, markingAll, onRetry, onBack, onRead, onMarkAll, onLoadMore, onFarms, onVolunteer, onWallet }: {
  state: NotificationCenterState;
  actionError: string | null;
  loadingMore: boolean;
  markingAll: boolean;
  onRetry: () => void;
  /** Back, and the Home item in the bottom bar. */
  onBack: () => void;
  onRead: (notification: AppNotification) => void;
  onMarkAll: () => void;
  onLoadMore: () => void;
  onFarms?: () => void;
  onVolunteer?: () => void;
  onWallet?: () => void;
}) {
  const [preview, setPreview] = useState<AppNotification | null>(null);
  const notifications = useMemo(() => state.status !== 'ready' ? [] :
    state.notifications.length > 0 ? state.notifications : preview ? [preview] : [], [preview, state]);
  const unread = notifications.filter(item => !item.readAt).length;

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

  const intro = (
    <View style={styles.intro}>
      <CommunityMutedText>Changes to volunteer opportunities you joined appear here.</CommunityMutedText>
      {unread > 0 && (
        <CommunityButton
          size="small"
          tone="outline"
          label={markingAll ? 'Marking…' : 'Mark all read'}
          onPress={markingAll ? undefined : markAll}
          style={styles.markAll}
        />
      )}
    </View>
  );

  let body;
  if (state.status === 'loading') {
    body = <CommunityLoading label="Loading notifications…" />;
  } else if (state.status === 'error') {
    body = (
      <CommunityMessageCard
        alert
        title="Couldn’t load notifications"
        message={state.message}
        action={{ label: 'Try again', onPress: onRetry, tone: 'leaf' }}
      />
    );
  } else if (state.notifications.length === 0 && !preview) {
    body = (
      <CommunityMessageCard
        title="No notifications yet"
        message="When a farm changes an opportunity you joined, its update will appear here."
        action={{ label: 'Show demo notification', onPress: () => setPreview(createPreviewNotification()), tone: 'leaf' }}
      />
    );
  } else {
    body = (
      <>
        {notifications.map(item => {
          const isUnread = !item.readAt;
          const isPreview = item.id === PREVIEW_NOTIFICATION_ID;
          return (
            <Pressable
              key={item.id}
              accessibilityRole={isUnread ? 'button' : undefined}
              accessibilityLabel={`${isUnread ? 'Unread' : 'Read'} notification: ${item.title}`}
              onPress={isUnread ? () => read(item) : undefined}
              style={({ pressed }) => pressed && styles.pressed}
            >
              <CommunityCard highlight={isUnread} style={styles.card}>
                {isPreview && <Text style={[CommunityType.caption, styles.previewLabel]}>DEMO PREVIEW</Text>}
                <View style={styles.titleRow}>
                  {isUnread && <View accessibilityLabel="Unread" style={styles.dot} />}
                  <Text style={[CommunityType.body, styles.title]}>{item.title}</Text>
                  <Text style={[CommunityType.caption, styles.gray]}>{formatActivityTime(item.createdAt)}</Text>
                </View>
                <Text style={[CommunityType.body, styles.gray]}>{item.message}</Text>
                <View style={styles.fields}>
                  {item.changedFields.map(field => <CommunityChip key={field} label={field} />)}
                </View>
                {isUnread && <Text style={[CommunityType.caption, styles.gray]}>Tap to mark as read</Text>}
              </CommunityCard>
            </Pressable>
          );
        })}
        {state.nextBefore && (
          <CommunityButton
            size="small"
            tone="outline"
            label={loadingMore ? 'Loading…' : 'Load more'}
            onPress={loadingMore ? undefined : onLoadMore}
          />
        )}
      </>
    );
  }

  return (
    <CommunityShell
      detail
      onBack={onBack}
      backAccessibilityLabel="Back to home"
      title="Notifications"
      belowTitle={intro}
      nav={communityNav(null, { onHome: onBack, onFarms, onVolunteer, onWallet })}
    >
      {actionError && <ErrorBanner message={actionError} />}
      {body}
    </CommunityShell>
  );
}

const styles = StyleSheet.create({
  intro: { gap: CommunityLayout.cardGap },
  markAll: { alignSelf: 'flex-start' },
  pressed: { opacity: 0.85 },
  card: { gap: CommunityLayout.cardGap },
  previewLabel: { color: CommunityColors.leaf, fontWeight: '700', letterSpacing: 0.8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: CommunityLayout.listGap },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: CommunityColors.leaf },
  title: { flex: 1, minWidth: 0, fontWeight: '600', color: CommunityColors.forest },
  gray: { color: CommunityColors.darkGray },
  fields: { flexDirection: 'row', flexWrap: 'wrap', gap: CommunityLayout.listGap },
});
