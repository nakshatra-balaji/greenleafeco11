import { fireEvent, render, screen } from '@testing-library/react-native';

import FarmApprovalsScreen from '@/app/(app)/(admin)/farm-approvals';
import { AdminHomeView } from '@/components/admin-home-view';
import { approveFarm, listFarmsAwaitingApproval } from '@/services/admin-service';

const mockDismissTo = jest.fn();
const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ dismissTo: mockDismissTo, replace: mockReplace }),
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual('react').useEffect(effect, [effect]),
}));

jest.mock('@/services/admin-service', () => ({
  approveFarm: jest.fn(),
  listFarmsAwaitingApproval: jest.fn(),
}));

const farm = {
  id: 'farm-1',
  name: 'Juniper Ridge Farm',
  contactPerson: 'Avery Chen',
  contactEmail: null,
  contactPhone: null,
  address: { street: '10 Ridge Road', city: 'Atlanta', state: 'GA', zip: '30301' },
  description: 'A community farm.',
  signedUpAt: '2026-11-15T12:00:00Z',
  setupAt: '2026-11-16T12:00:00Z',
};

it('opens the live approval row when reporting is unavailable', async () => {
  const onPress = jest.fn();
  await render(<AdminHomeView
    name="James"
    state={{ status: 'unavailable' }}
    recentActivity={{ status: 'loading' }}
    farmApproval={{ queue: { status: 'ready', page: { farms: [farm], nextAfter: null } }, onPress }}
    onInviteUser={jest.fn()}
    signOut={{ signingOut: false, error: null, onSignOut: jest.fn() }}
  />);
  await fireEvent.press(screen.getByRole('button', { name: '1 farm awaiting approval' }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

it('keeps the selected farm on a failed approval and refreshes the queue on retry', async () => {
  jest.mocked(listFarmsAwaitingApproval)
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce({ farms: [farm], nextAfter: null })
    .mockResolvedValueOnce({ farms: [], nextAfter: null });
  jest.mocked(approveFarm)
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce({ id: farm.id, name: farm.name, approvedAt: '2026-11-17T12:00:00Z' });

  await render(<FarmApprovalsScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: 'Retry' }));
  expect(screen.getByRole('tab', { name: 'Home' })).toBeSelected();
  await fireEvent.press(await screen.findByRole('button', { name: /Juniper Ridge Farm/ }));
  expect(screen.getByText('Avery Chen')).toBeOnTheScreen();
  expect(screen.getByRole('tab', { name: 'Home' })).toBeSelected();

  await fireEvent.press(screen.getByRole('button', { name: 'Approve' }));
  expect(screen.getByText('Farm approval can’t be undone.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByText('Farm approval can’t be undone.')).toBeNull();
  expect(approveFarm).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Approve' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm approval' }));
  expect(await screen.findByText('The farm could not be approved. Try again.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm approval' }));

  expect(approveFarm).toHaveBeenLastCalledWith(farm.id);
  expect(await screen.findByText('No farms are waiting')).toBeOnTheScreen();
  expect(screen.getByText('Juniper Ridge Farm was approved.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Dismiss approval message' }));
  expect(screen.queryByText('Juniper Ridge Farm was approved.')).toBeNull();

  await fireEvent.press(screen.getByRole('tab', { name: 'Criteria' }));
  expect(mockReplace).toHaveBeenLastCalledWith('/criteria');
  await fireEvent.press(screen.getByRole('tab', { name: 'Audit log' }));
  expect(mockReplace).toHaveBeenLastCalledWith('/audit');
  await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
  expect(mockDismissTo).toHaveBeenLastCalledWith('/home');
});
