import { fireEvent, render, screen } from '@testing-library/react-native';

import { NotificationCenterView } from '@/components/notification-center-view';
import type { AppNotification } from '@/services/notification-service';

const handlers = {
  onRetry: jest.fn(),
  onBack: jest.fn(),
  onRead: jest.fn(),
  onMarkAll: jest.fn(),
  onLoadMore: jest.fn(),
};

const unread: AppNotification = {
  id: '00000000-0000-0000-0000-000000191001',
  opportunityId: '00000000-0000-0000-0000-000000191002',
  kind: 'volunteer_opportunity_changed',
  title: 'Volunteer opportunity changed',
  message: 'The farm changed schedule for “Harvest morning”. Review the latest details.',
  changedFields: ['schedule', 'safety information'],
  createdAt: new Date().toISOString(),
  readAt: null,
};

async function view(state: React.ComponentProps<typeof NotificationCenterView>['state'], extra = {}) {
  return await render(
    <NotificationCenterView
      state={state}
      actionError={null}
      loadingMore={false}
      markingAll={false}
      {...handlers}
      {...extra}
    />,
  );
}

beforeEach(() => jest.clearAllMocks());

describe('notification center', () => {
  it('shows loading, failure, retry, and empty states', async () => {
    const rendered = await view({ status: 'loading' });
    expect(screen.getByText('Loading notifications…')).toBeOnTheScreen();

    await rendered.rerender(
      <NotificationCenterView
        state={{ status: 'error', message: 'Notifications could not be loaded.' }}
        actionError={null}
        loadingMore={false}
        markingAll={false}
        {...handlers}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(handlers.onRetry).toHaveBeenCalledTimes(1);

    await rendered.rerender(
      <NotificationCenterView
        state={{ status: 'ready', notifications: [], nextBefore: null }}
        actionError={null}
        loadingMore={false}
        markingAll={false}
        {...handlers}
      />,
    );
    expect(screen.getByText('No notifications yet')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Show demo notification' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Notifications' })).toBeNull();
  });

  it('shows an interactive demo notification without calling the backend', async () => {
    await view({ status: 'ready', notifications: [], nextBefore: null });

    await fireEvent.press(screen.getByRole('button', { name: 'Show demo notification' }));
    expect(screen.getByText('DEMO PREVIEW')).toBeOnTheScreen();
    expect(screen.getByText(/Green Valley Farm changed the schedule/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Unread notification: Volunteer opportunity changed' }));
    expect(screen.getByLabelText('Read notification: Volunteer opportunity changed')).toBeOnTheScreen();
    expect(handlers.onRead).not.toHaveBeenCalled();
  });

  it('shows changed fields and marks an unread notification', async () => {
    await view({ status: 'ready', notifications: [unread], nextBefore: null });

    expect(screen.getByText('schedule')).toBeOnTheScreen();
    expect(screen.getByText('safety information')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: `Unread notification: ${unread.title}` }));
    expect(handlers.onRead).toHaveBeenCalledWith(unread);
  });

  it('marks all unread notifications and loads the next page', async () => {
    await view({ status: 'ready', notifications: [unread], nextBefore: 'next-page' });

    await fireEvent.press(screen.getByRole('button', { name: 'Mark all read' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Load more' }));
    expect(handlers.onMarkAll).toHaveBeenCalledTimes(1);
    expect(handlers.onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('does not make an already-read notification actionable', async () => {
    await view({ status: 'ready', notifications: [{ ...unread, readAt: new Date().toISOString() }], nextBefore: null });
    expect(screen.getByLabelText(`Read notification: ${unread.title}`)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Mark all read' })).toBeNull();
  });
});
