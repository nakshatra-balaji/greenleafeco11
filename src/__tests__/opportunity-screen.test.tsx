import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import CreateOpportunity from '@/app/(app)/(farm)/create-opportunity';
import { listMyOpportunities, postOpportunity, updateOpportunity, deleteOpportunity, setAcceptingVolunteers, cancelOpportunity, type MyOpportunity } from '@/services/volunteer-service';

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
  for (const [label, time] of [['Starts', '09:00'], ['Ends', '12:00']]) {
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
it('locks signed-up terms, saves other changes, and stops signups', async () => {
  await open('/create-opportunity?id=opp-1');
  expect(await screen.findByRole('button', { name: 'Starts' })).toBeDisabled();
  expect(screen.getByLabelText('Activity value')).toHaveProp('editable', false);
  expect(screen.queryByRole('button', { name: 'Delete opportunity' })).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Activity title'), 'Updated title');
  await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
  expect(updateOpportunity).toHaveBeenCalledWith('opp-1', expect.objectContaining({ title: 'Updated title', startAt: item.startAt }));
  await fireEvent.press(screen.getByRole('button', { name: 'Stop accepting volunteers' }));
  expect(setAcceptingVolunteers).toHaveBeenCalledWith('opp-1', false);
  expect(await screen.findByRole('button', { name: 'Start accepting volunteers' })).toBeOnTheScreen();
});
it('cancels one with signups after confirming, with the optional reason, and then shows it read-only', async () => {
  const done = { ...item, status: 'not_accepting_volunteers' as const, cancelledAt: '2090-06-20T15:00:00.000Z', cancelledReason: 'Rain all week.' };
  jest.mocked(cancelOpportunity).mockResolvedValue(done);
  await open('/create-opportunity?id=opp-1');
  expect(await screen.findByText(/can’t be deleted. You can stop accepting volunteers, or cancel it/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Cancel opportunity' }));
  expect(cancelOpportunity).not.toHaveBeenCalled();
  expect(screen.getByText(/This is final and can’t be undone/)).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Reason for cancelling (optional)'), 'Rain all week.');
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm cancellation' }));
  expect(cancelOpportunity).toHaveBeenCalledWith('opp-1', 'Rain all week.');
  expect(await screen.findByText('Opportunity cancelled.')).toBeOnTheScreen();
  expect(screen.getByText(/^Cancelled · 2 of 8 spots filled/)).toBeOnTheScreen();
  expect(screen.getByText(/Your farm cancelled this opportunity on 2090-06-20/)).toBeOnTheScreen();
  expect(screen.getByText('Reason given: Rain all week.')).toBeOnTheScreen();
  for (const name of ['Save changes', 'Stop accepting volunteers', 'Start accepting volunteers', 'Cancel opportunity']) {
    expect(screen.queryByRole('button', { name })).toBeNull();
  }
  expect(screen.getByLabelText('Activity title')).toHaveProp('editable', false);
  expect(screen.getByLabelText('Safety information')).toHaveProp('editable', false);
  expect(screen.getByRole('checkbox', { name: 'Outdoor terrain' })).toBeDisabled();
});
it('keeps the opportunity when the farm backs out, and shows a failed cancel', async () => {
  await open('/create-opportunity?id=opp-1');
  await fireEvent.press(await screen.findByRole('button', { name: 'Cancel opportunity' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Keep opportunity' }));
  expect(screen.queryByRole('button', { name: 'Confirm cancellation' })).toBeNull();
  expect(cancelOpportunity).not.toHaveBeenCalled();
  jest.mocked(cancelOpportunity).mockRejectedValueOnce({ code: 'INVALID_STATE_TRANSITION', message: "This opportunity has already started, so it can't be cancelled.", retryable: false });
  await fireEvent.press(screen.getByRole('button', { name: 'Cancel opportunity' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm cancellation' }));
  expect(cancelOpportunity).toHaveBeenCalledWith('opp-1', '');
  expect(await screen.findByText("This opportunity has already started, so it can't be cancelled.")).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeOnTheScreen();
});
it('opens an already cancelled opportunity read-only, without a reason line when none was given', async () => {
  jest.mocked(listMyOpportunities).mockResolvedValue({ opportunities: [{ ...item, status: 'not_accepting_volunteers', cancelledAt: '2090-06-20T15:00:00.000Z' }], nextBefore: null });
  await open('/create-opportunity?id=opp-1');
  expect(await screen.findByText(/Your farm cancelled this opportunity/)).toBeOnTheScreen();
  expect(screen.queryByText(/Reason given/)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
  expect(screen.queryByText(/locked while volunteers are signed up/)).toBeNull();
});
it('offers no cancelling once an opportunity with signups has started', async () => {
  jest.mocked(listMyOpportunities).mockResolvedValue({ opportunities: [{ ...item, startAt: '2020-07-01T13:00:00.000Z', endAt: '2090-07-01T16:00:00.000Z' }], nextBefore: null });
  await open('/create-opportunity?id=opp-1');
  expect(await screen.findByText(/has started, so it can’t be deleted or cancelled/)).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Cancel opportunity' })).toBeNull();
});
it('confirms deletion before calling the service', async () => {
  jest.mocked(listMyOpportunities).mockResolvedValue({ opportunities: [{ ...item, deletable: true, termsLocked: false, spotsTaken: 0 }], nextBefore: null });
  await open('/create-opportunity?id=opp-1');
  await fireEvent.press(await screen.findByRole('button', { name: 'Delete opportunity' }));
  expect(deleteOpportunity).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm delete' }));
  expect(deleteOpportunity).toHaveBeenCalledWith('opp-1');
  expect(await screen.findByText('Dashboard')).toBeOnTheScreen();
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
