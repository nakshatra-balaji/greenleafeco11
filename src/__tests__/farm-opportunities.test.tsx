import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { FarmOpportunities } from '@/components/farm-opportunities';
import { listMyOpportunities, listOpportunityVolunteers, type MyOpportunity } from '@/services/volunteer-service';

jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ farm: { time_zone: 'America/Chicago' } }) }));
jest.mock('@/services/volunteer-service', () => ({ listMyOpportunities: jest.fn(), listOpportunityVolunteers: jest.fn(() => Promise.resolve([])) }));
const item = { id: 'one', title: 'Workday', startAt: '2090-07-01T13:00:00Z', endAt: '2090-07-01T16:00:00Z', capacity: 5, spotsTaken: 5, full: true, ended: false, status: 'accepting_volunteers' } as MyOpportunity;
beforeEach(() => { jest.mocked(listOpportunityVolunteers).mockReset().mockResolvedValue([]); });
function ManageStub() { return <Text>Manage form {useLocalSearchParams().id}</Text>; }
it('renders real counts and zone labels, pages, and opens Manage', async () => {
  jest.mocked(listMyOpportunities).mockResolvedValueOnce({ opportunities: [item], nextBefore: 'cursor' }).mockResolvedValueOnce({ opportunities: [{ ...item, id: 'two', title: 'Past workday', ended: true }], nextBefore: null });
  await renderRouter({ home: FarmOpportunities, 'manage-opportunity': ManageStub }, { initialUrl: '/home' });
  expect(await screen.findByText('5 of 5 spots filled')).toBeOnTheScreen();
  expect(screen.getByText('Full')).toBeOnTheScreen();
  expect(screen.getByText(/CDT/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Load more opportunities' }));
  expect(listMyOpportunities).toHaveBeenLastCalledWith({ before: 'cursor' });
  expect(await screen.findByText('Ended')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Manage Workday' }));
  expect(await screen.findByText('Manage form one')).toBeOnTheScreen();
});
it('marks a cancelled opportunity as cancelled, even once it has ended', async () => {
  jest.mocked(listMyOpportunities).mockReset().mockResolvedValueOnce({ opportunities: [{ ...item, ended: true, status: 'not_accepting_volunteers', cancelledAt: '2090-06-20T15:00:00Z' }], nextBefore: null });
  await renderRouter({ home: FarmOpportunities }, { initialUrl: '/home' });
  expect(await screen.findByText('Cancelled')).toBeOnTheScreen();
  expect(screen.queryByText('Ended')).toBeNull();
});
it('retries a failed list request and shows the real empty state', async () => {
  jest.mocked(listMyOpportunities).mockReset().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ opportunities: [], nextBefore: null });
  await renderRouter({ home: FarmOpportunities }, { initialUrl: '/home' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Retry opportunities' }));
  expect(await screen.findByText('No opportunities to display')).toBeOnTheScreen();
});

it('counts only unmarked volunteers on ended opportunities', async () => {
  jest.mocked(listMyOpportunities).mockReset().mockResolvedValue({ opportunities: [{ ...item, ended: true }], nextBefore: null });
  jest.mocked(listOpportunityVolunteers).mockResolvedValue([
    { signupId: 'a', name: 'Ana', status: 'signed_up', signedUpAt: '', termsVersion: 1, termsAcceptedAt: '', decidedAt: null },
    { signupId: 'b', name: 'Ben', status: 'complete', signedUpAt: '', termsVersion: 1, termsAcceptedAt: '', decidedAt: null },
    { signupId: 'c', name: 'Cam', status: 'incomplete', signedUpAt: '', termsVersion: 1, termsAcceptedAt: '', decidedAt: null },
    { signupId: 'd', name: 'Dee', status: 'cancelled', signedUpAt: '', termsVersion: 1, termsAcceptedAt: '', decidedAt: null },
  ]);
  await renderRouter({ home: FarmOpportunities }, { initialUrl: '/home' });
  expect(await screen.findByText('1 volunteer to confirm')).toBeOnTheScreen();
  expect(listOpportunityVolunteers).toHaveBeenCalledWith('one');
});
it('hides the reminder when all volunteers are marked and does not read upcoming rosters', async () => {
  jest.mocked(listMyOpportunities).mockReset().mockResolvedValue({ opportunities: [item, { ...item, id: 'past', ended: true }], nextBefore: null });
  jest.mocked(listOpportunityVolunteers).mockResolvedValue([{ signupId: 'a', name: 'Ana', status: 'complete', signedUpAt: '', termsVersion: 1, termsAcceptedAt: '', decidedAt: null }]);
  await renderRouter({ home: FarmOpportunities }, { initialUrl: '/home' });
  await screen.findByText('Ended');
  expect(listOpportunityVolunteers).toHaveBeenCalledTimes(1);
  expect(listOpportunityVolunteers).toHaveBeenCalledWith('past');
  expect(screen.queryByText(/volunteers? to confirm$/)).toBeNull();
});
it('retries a failed confirmation count', async () => {
  jest.mocked(listMyOpportunities).mockReset().mockResolvedValue({ opportunities: [{ ...item, ended: true }], nextBefore: null });
  jest.mocked(listOpportunityVolunteers).mockRejectedValueOnce(new Error('offline')).mockResolvedValue([]);
  await renderRouter({ home: FarmOpportunities }, { initialUrl: '/home' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Retry confirmation count' }));
  expect(listOpportunityVolunteers).toHaveBeenCalledTimes(2);
});
