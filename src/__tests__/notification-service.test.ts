import { createNotificationService, NOTIFICATIONS_PAGE_SIZE } from '@/services/notification-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const ID = '00000000-0000-0000-0000-000000191001';
const OPPORTUNITY_ID = '00000000-0000-0000-0000-000000191002';

function row(index = 1) {
  return {
    id: `00000000-0000-0000-0000-${String(191000 + index).padStart(12, '0')}`,
    volunteer_opportunity_id: OPPORTUNITY_ID,
    kind: 'volunteer_opportunity_changed',
    title: 'Volunteer opportunity changed',
    message: 'The farm changed description for “Harvest morning”. Review the latest details.',
    changed_fields: ['description'],
    created_at: `2026-11-17T12:${String(index).padStart(2, '0')}:00.123456+00:00`,
    read_at: null,
  };
}

describe('notificationService', () => {
  it('maps a page and asks for one extra notification', async () => {
    const fake = createFakeSupabaseClient();
    fake.rpc.mockResolvedValue({ data: [row()], error: null });
    await expect(createNotificationService(fake.client).listNotifications()).resolves.toEqual({
      notifications: [{
        id: row().id,
        opportunityId: OPPORTUNITY_ID,
        kind: 'volunteer_opportunity_changed',
        title: 'Volunteer opportunity changed',
        message: row().message,
        changedFields: ['description'],
        createdAt: row().created_at,
        readAt: null,
      }],
      nextBefore: null,
    });
    expect(fake.rpc).toHaveBeenCalledWith('my_notifications', {
      p_limit: NOTIFICATIONS_PAGE_SIZE + 1,
      p_before_created_at: undefined,
      p_before_id: undefined,
    });
  });

  it('makes and consumes a cursor without losing timestamp precision', async () => {
    const first = createFakeSupabaseClient();
    first.rpc.mockResolvedValue({
      data: Array.from({ length: NOTIFICATIONS_PAGE_SIZE + 1 }, (_, index) => row(index + 1)),
      error: null,
    });
    const page = await createNotificationService(first.client).listNotifications();
    expect(page.notifications).toHaveLength(NOTIFICATIONS_PAGE_SIZE);
    expect(page.nextBefore).toEqual(expect.any(String));

    const second = createFakeSupabaseClient();
    second.rpc.mockResolvedValue({ data: [], error: null });
    await createNotificationService(second.client).listNotifications({ before: page.nextBefore! });
    expect(second.rpc).toHaveBeenCalledWith('my_notifications', {
      p_limit: NOTIFICATIONS_PAGE_SIZE + 1,
      p_before_created_at: row(NOTIFICATIONS_PAGE_SIZE).created_at,
      p_before_id: row(NOTIFICATIONS_PAGE_SIZE).id,
    });
  });

  it('rejects a cursor it did not create', async () => {
    const fake = createFakeSupabaseClient();
    await expect(createNotificationService(fake.client).listNotifications({ before: 'bad' })).rejects.toMatchObject({
      code: 'VALIDATION_FAILED', fieldErrors: { before: expect.any(String) },
    });
    expect(fake.rpc).not.toHaveBeenCalled();
  });

  it('gets the unread count', async () => {
    const fake = createFakeSupabaseClient();
    fake.rpc.mockResolvedValue({ data: 3, error: null });
    await expect(createNotificationService(fake.client).getUnreadNotificationCount()).resolves.toBe(3);
    expect(fake.rpc).toHaveBeenCalledWith('unread_notification_count');
  });

  it('marks one notification read after validating its ID', async () => {
    const fake = createFakeSupabaseClient();
    fake.rpc.mockResolvedValue({ data: '2026-11-17T13:00:00Z', error: null });
    await expect(createNotificationService(fake.client).markNotificationRead(` ${ID} `)).resolves.toBe('2026-11-17T13:00:00Z');
    expect(fake.rpc).toHaveBeenCalledWith('mark_notification_read', { p_notification_id: ID });

    await expect(createNotificationService(fake.client).markNotificationRead('notification')).rejects.toMatchObject({
      code: 'VALIDATION_FAILED', fieldErrors: { notificationId: expect.any(String) },
    });
  });

  it('marks every notification read', async () => {
    const fake = createFakeSupabaseClient();
    fake.rpc.mockResolvedValue({ data: 4, error: null });
    await expect(createNotificationService(fake.client).markAllNotificationsRead()).resolves.toBe(4);
    expect(fake.rpc).toHaveBeenCalledWith('mark_all_notifications_read');
  });

  it('maps database and connection failures', async () => {
    const forbidden = createFakeSupabaseClient();
    forbidden.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Community member required' } });
    await expect(createNotificationService(forbidden.client).listNotifications()).rejects.toMatchObject({ code: 'FORBIDDEN' });

    const offline = createFakeSupabaseClient();
    offline.rpc.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(createNotificationService(offline.client).getUnreadNotificationCount()).rejects.toMatchObject({
      code: 'UNAVAILABLE', retryable: true,
    });
  });
});
