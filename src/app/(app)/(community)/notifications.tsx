import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { NotificationCenterView, type NotificationCenterState } from '@/components/notification-center-view';
import { isAppError } from '@/services/errors';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from '@/services/notification-service';

function messageFor(error: unknown, fallback: string) {
  return isAppError(error) ? error.message : fallback;
}

export default function NotificationsScreen() {
  const router = useRouter();
  const [state, setState] = useState<NotificationCenterState>({ status: 'loading' });
  const [actionError, setActionError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    setActionError(null);
    try {
      const page = await listNotifications();
      setState({ status: 'ready', ...page });
    } catch (error) {
      setState({ status: 'error', message: messageFor(error, 'Notifications could not be loaded.') });
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  async function read(notification: AppNotification) {
    if (notification.readAt) return;
    setActionError(null);
    try {
      const readAt = await markNotificationRead(notification.id);
      setState(current => current.status === 'ready' ? {
        ...current,
        notifications: current.notifications.map(item => item.id === notification.id ? { ...item, readAt } : item),
      } : current);
    } catch (error) {
      setActionError(messageFor(error, 'The notification could not be marked as read.'));
    }
  }

  async function markAll() {
    setMarkingAll(true);
    setActionError(null);
    try {
      await markAllNotificationsRead();
      const readAt = new Date().toISOString();
      setState(current => current.status === 'ready' ? {
        ...current,
        notifications: current.notifications.map(item => item.readAt ? item : { ...item, readAt }),
      } : current);
    } catch (error) {
      setActionError(messageFor(error, 'Notifications could not be marked as read.'));
    } finally {
      setMarkingAll(false);
    }
  }

  async function loadMore() {
    if (state.status !== 'ready' || !state.nextBefore) return;
    setLoadingMore(true);
    setActionError(null);
    try {
      const page = await listNotifications({ before: state.nextBefore });
      setState(current => current.status === 'ready' ? {
        status: 'ready',
        notifications: [...current.notifications, ...page.notifications],
        nextBefore: page.nextBefore,
      } : current);
    } catch (error) {
      setActionError(messageFor(error, 'More notifications could not be loaded.'));
    } finally {
      setLoadingMore(false);
    }
  }

  return <NotificationCenterView
    state={state}
    actionError={actionError}
    loadingMore={loadingMore}
    markingAll={markingAll}
    onRetry={() => void load()}
    onBack={() => router.replace('/home')}
    onRead={notification => void read(notification)}
    onMarkAll={() => void markAll()}
    onLoadMore={() => void loadMore()}
    onFarms={() => router.navigate('/farms')}
    onVolunteer={() => router.navigate('/volunteer')}
    onWallet={() => router.navigate('/wallet')}
  />;
}
