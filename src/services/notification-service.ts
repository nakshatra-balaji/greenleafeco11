import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { mapError } from '@/services/errors';

export type NotificationKind = 'volunteer_opportunity_changed' | 'volunteer_opportunity_cancelled';

export interface AppNotification {
  id: string;
  /** Null once the opportunity is gone, as when its farm deleted its account; the message still names it. */
  opportunityId: string | null;
  kind: NotificationKind;
  title: string;
  message: string;
  changedFields: string[];
  createdAt: string;
  readAt: string | null;
}

export interface NotificationsPage {
  notifications: AppNotification[];
  nextBefore: string | null;
}

export const NOTIFICATIONS_PAGE_SIZE = 20;

type NotificationClient = Pick<typeof supabase, 'rpc'>;

type NotificationRow = {
  id: string;
  volunteer_opportunity_id: string | null;
  kind: NotificationKind;
  title: string;
  message: string;
  changed_fields: string[];
  created_at: string;
  read_at: string | null;
};

type NotificationCursor = { created_at: string; id: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validationError(field: string, message: string): AppError {
  return { code: 'VALIDATION_FAILED', message, fieldErrors: { [field]: message }, retryable: false };
}

function encodeCursor(row: NotificationRow): string {
  return encodeURIComponent(JSON.stringify({ created_at: row.created_at, id: row.id } satisfies NotificationCursor));
}

function decodeCursor(value: string): NotificationCursor {
  try {
    const cursor = JSON.parse(decodeURIComponent(value)) as Partial<NotificationCursor>;
    if (
      typeof cursor.created_at !== 'string' || Number.isNaN(Date.parse(cursor.created_at)) ||
      typeof cursor.id !== 'string' || !UUID_PATTERN.test(cursor.id)
    ) throw new Error('Invalid cursor');
    return { created_at: cursor.created_at, id: cursor.id.toLowerCase() };
  } catch {
    throw validationError('before', 'That page of notifications is no longer valid. Start again.');
  }
}

function validNotificationId(value: string): string {
  const id = value.trim();
  if (!UUID_PATTERN.test(id)) throw validationError('notificationId', 'Notification ID is not valid.');
  return id.toLowerCase();
}

function toNotification(row: NotificationRow): AppNotification {
  return {
    id: row.id,
    opportunityId: row.volunteer_opportunity_id,
    kind: row.kind,
    title: row.title,
    message: row.message,
    changedFields: row.changed_fields,
    createdAt: row.created_at,
    readAt: row.read_at,
  };
}

export function createNotificationService(client: NotificationClient) {
  async function listNotifications(options: { before?: string } = {}): Promise<NotificationsPage> {
    const cursor = options.before ? decodeCursor(options.before) : undefined;
    let result;
    try {
      result = await client.rpc('my_notifications', {
        p_limit: NOTIFICATIONS_PAGE_SIZE + 1,
        p_before_created_at: cursor?.created_at,
        p_before_id: cursor?.id,
      });
    } catch (error) {
      throw mapError(error);
    }
    if (result.error) throw mapError(result.error);
    const rows = (result.data ?? []) as unknown as NotificationRow[];
    const shown = rows.slice(0, NOTIFICATIONS_PAGE_SIZE);
    const last = shown[shown.length - 1];
    return {
      notifications: shown.map(toNotification),
      nextBefore: rows.length > NOTIFICATIONS_PAGE_SIZE ? encodeCursor(last) : null,
    };
  }

  async function getUnreadNotificationCount(): Promise<number> {
    let result;
    try {
      result = await client.rpc('unread_notification_count');
    } catch (error) {
      throw mapError(error);
    }
    if (result.error) throw mapError(result.error);
    return result.data ?? 0;
  }

  async function markNotificationRead(notificationId: string): Promise<string> {
    const id = validNotificationId(notificationId);
    let result;
    try {
      result = await client.rpc('mark_notification_read', { p_notification_id: id });
    } catch (error) {
      throw mapError(error);
    }
    if (result.error) throw mapError(result.error);
    return result.data as string;
  }

  async function markAllNotificationsRead(): Promise<number> {
    let result;
    try {
      result = await client.rpc('mark_all_notifications_read');
    } catch (error) {
      throw mapError(error);
    }
    if (result.error) throw mapError(result.error);
    return result.data ?? 0;
  }

  return { listNotifications, getUnreadNotificationCount, markNotificationRead, markAllNotificationsRead };
}

const defaultNotificationService = createNotificationService(supabase);

export const {
  listNotifications,
  getUnreadNotificationCount,
  markNotificationRead,
  markAllNotificationsRead,
} = defaultNotificationService;
