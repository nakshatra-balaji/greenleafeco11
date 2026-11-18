import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import CreateOpportunity from '@/app/(app)/(farm)/create-opportunity';
import { listMyOpportunities, postOpportunity, updateOpportunity, setAcceptingVolunteers, type MyOpportunity } from '@/services/volunteer-service';

let mockApproved = true;
jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ farm: { farm_name: 'Maple', approval_status: mockApproved, listed_status: false, time_zone: 'America/New_York' } }) }));
jest.mock('@/services/volunteer-service', () => ({ listMyOpportunities: jest.fn(), postOpportunity: jest.fn(), updateOpportunity: jest.fn(), deleteOpportunity: jest.fn(), setAcceptingVolunteers: jest.fn(), cancelOpportunity: jest.fn(), MAX_CANCEL_REASON_LENGTH: 500 }));
const item: MyOpportunity = { id: 'opp-1', title: 'Plant seedlings', description: '', capacity: 8, startAt: '2090-07-01T13:00:00.000Z', endAt: '2090-07-01T16:00:00.000Z', status: 'accepting_volunteers', ended: false, tokenAmount: 15, completionRequirements: 'Finish a row', safetyInfo: '', accessibilityInfo: '', accessibilityFeatures: [], cancelledAt: null, cancelledReason: null, termsVersion: 1, createdAt: '', updatedAt: '', spotsTaken: 2, full: false, termsLocked: true, deletable: false };
beforeEach(() => {
  jest.clearAllMocks(); mockApproved = true;
  jest.mocked(listMyOpportunities).mockResolvedValue({ opportunities: [item], nextBefore: null });
  jest.mocked(postOpportunity).mockResolvedValue(item);
  jest.mocked(updateOpportunity).mockResolvedValue(item);
  jest.mocked(setAcceptingVolunteers).mockResolvedValue({ ...item, status: 'not_accepting_volunteers' });
});
async function open(url = '/create-opportunity') {
  await renderRouter({ 'create-opportunity': CreateOpportunity, home: () => <Text>Dashboard</Text> }, { initialUrl: url });
}
async function fill() {
  for (const [label, value] of [['Activity title', 'Plant seedlings'], ['Volunteer capacity', '8'], ['Date', '2090-07-01'], ['Activity value', '15']]) await fireEvent.changeText(screen.getByLabelText(label), value);
  // Shown in 12-hour time; the form keeps 09:00 and 12:00.
  for (const [label, time] of [['Starts', '9:00 AM'], ['Ends', '12:00 PM']]) {
    await fireEvent.press(screen.getByRole('button', { name: label }));
    await fireEvent.press(screen.getByRole('radio', { name: `${label} ${time}` }));
  }
}
it('posts in the farm zone, warns an unlisted farm, and opens management', async () => {
  await open(); await fill();
  await fireEvent.press(screen.getByRole('button', { name: 'Post opportunity' }));
  expect(postOpportunity).toHaveBeenCalledWith(expect.objectContaining({ startAt: item.startAt, endAt: item.endAt, capacity: 8, tokenAmount: 15 }));
  expect(await screen.findByText(/Volunteers cannot see it/)).toBeOnTheScreen();
  expect(await screen.findByRole('button', { name: 'Save changes' })).toBeOnTheScreen();
});
it('shows validation and lets the farm retry a failed post', async () => {
  await open(); await fill();
  await fireEvent.changeText(screen.getByLabelText('Volunteer capacity'), '501');
  await fireEvent.press(screen.getByRole('button', { name: 'Post opportunity' }));
  expect(await screen.findByText(/Capacity must/)).toBeOnTheScreen(); expect(postOpportunity).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByLabelText('Volunteer capacity'), '8');
  jest.mocked(postOpportunity).mockRejectedValueOnce(new Error('Network unavailable'));
  await fireEvent.press(screen.getByRole('button', { name: 'Post opportunity' }));
  expect(await screen.findByText('Network unavailable')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Post opportunity' }));
  expect(await screen.findByText(/Opportunity posted/)).toBeOnTheScreen();
});
it('locks signed-up terms and saves other changes', async () => {
  await open('/create-opportunity?id=opp-1');
  expect(await screen.findByRole('button', { name: 'Starts' })).toBeDisabled();
  expect(screen.getByLabelText('Activity value')).toHaveProp('editable', false);
  expect(screen.queryByRole('button', { name: 'Delete opportunity' })).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Activity title'), 'Updated title');
  await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
  expect(updateOpportunity).toHaveBeenCalledWith('opp-1', expect.objectContaining({ title: 'Updated title', startAt: item.startAt }));
});
it('blocks an unapproved farm on the direct creation route', async () => {
  mockApproved = false; await open(); await fill();
  expect(screen.getByRole('button', { name: 'Post opportunity' })).toBeDisabled();
  expect(postOpportunity).not.toHaveBeenCalled();
});
it('preserves existing instants after a zone change moves the end onto another date', async () => {
  const shifted = { ...item, termsLocked: false, startAt: '2090-07-02T03:00:00.000Z', endAt: '2090-07-02T05:00:00.000Z' };
  jest.mocked(listMyOpportunities).mockResolvedValue({ opportunities: [shifted], nextBefore: null });
  await open('/create-opportunity?id=opp-1');
  await screen.findByLabelText('Activity title');
  await fireEvent.changeText(screen.getByLabelText('Activity title'), 'New name');
  await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
  expect(updateOpportunity).toHaveBeenCalledWith('opp-1', expect.objectContaining({ startAt: shifted.startAt, endAt: shifted.endAt }));
});
it('rejects reducing capacity below occupied spots', async () => {
  await open('/create-opportunity?id=opp-1');
  await screen.findByLabelText('Volunteer capacity');
  await fireEvent.changeText(screen.getByLabelText('Volunteer capacity'), '1');
  await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
  expect(await screen.findByText('Capacity cannot be below the occupied spots.')).toBeOnTheScreen();
  expect(updateOpportunity).not.toHaveBeenCalled();
});
