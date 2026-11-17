import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import ManageOpportunity from '@/app/(app)/(farm)/manage-opportunity';
import { listMyOpportunities, listOpportunityVolunteers, completeSignup, markSignupIncomplete, deleteOpportunity, setAcceptingVolunteers, type MyOpportunity, type Signup } from '@/services/volunteer-service';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ farm: { time_zone: 'America/New_York', approval_status: true } }) }));
jest.mock('@/services/volunteer-service', () => ({ ...jest.requireActual('@/services/volunteer-service'), listMyOpportunities: jest.fn(), listOpportunityVolunteers: jest.fn(), completeSignup: jest.fn(), markSignupIncomplete: jest.fn(), deleteOpportunity: jest.fn(), setAcceptingVolunteers: jest.fn() }));
const item: MyOpportunity = { id: 'opp-1', title: 'Plant seedlings', description: 'Prepare the beds', capacity: 8, startAt: '2020-07-01T13:00:00Z', endAt: '2020-07-01T16:00:00Z', status: 'accepting_volunteers', ended: true, tokenAmount: 15, completionRequirements: 'Finish a row', safetyInfo: 'Bring gloves', accessibilityInfo: 'Flat paths', accessibilityFeatures: ['outdoor_terrain'], createdAt: '', updatedAt: '', spotsTaken: 2, full: false, termsLocked: true, deletable: false };
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(listMyOpportunities).mockResolvedValue({ opportunities: [item], nextBefore: null });
  jest.mocked(listOpportunityVolunteers).mockResolvedValue([{ signupId: 'signup-1', name: 'Ana', status: 'signed_up', signedUpAt: '' }]);
  jest.mocked(completeSignup).mockResolvedValue({ id: 'signup-1', status: 'complete' } as Signup);
  jest.mocked(markSignupIncomplete).mockResolvedValue({ id: 'signup-1', status: 'incomplete' } as Signup);
});
async function open() {
  await renderRouter({ 'manage-opportunity': ManageOpportunity, 'create-opportunity': () => <Text>Edit form</Text>, home: () => <Text>Dashboard</Text> }, { initialUrl: '/manage-opportunity?id=opp-1' });
  await screen.findByRole('button', { name: 'Edit opportunity' });
}
it('shows saved details and volunteers before opening a separate edit page', async () => {
  await open();
  expect(screen.getByText('Prepare the beds')).toBeOnTheScreen();
  expect(screen.getByText('Finish a row')).toBeOnTheScreen();
  expect(screen.getByText('Bring gloves')).toBeOnTheScreen();
  expect(await screen.findByText('Ana')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Activity title')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Edit opportunity' }));
  expect(await screen.findByText('Edit form')).toBeOnTheScreen();
});
it('confirms completion and removes the actions once completed', async () => {
  await open();
  await fireEvent.press(await screen.findByRole('button', { name: 'Complete Ana' }));
  expect(completeSignup).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm completion' }));
  expect(completeSignup).toHaveBeenCalledWith('signup-1');
  expect(await screen.findByText('Completed')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Complete Ana' })).toBeNull();
});
it('requires a visible-to-volunteer reason and lets incomplete become complete', async () => {
  await open();
  await fireEvent.press(await screen.findByRole('button', { name: 'Incomplete Ana' }));
  expect(screen.getByText(/The volunteer will see it/)).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Confirm incomplete' })).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('Incomplete reason'), 'Left before finishing');
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm incomplete' }));
  expect(markSignupIncomplete).toHaveBeenCalledWith('signup-1', 'Left before finishing');
  expect(await screen.findByText('Not completed')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Incomplete Ana' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Complete Ana' })).toBeEnabled();
});
it('keeps completion disabled before the start', async () => {
  jest.mocked(listMyOpportunities).mockResolvedValue({ opportunities: [{ ...item, startAt: '2090-07-01T13:00:00Z' }], nextBefore: null });
  await open();
  expect(await screen.findByRole('button', { name: 'Complete Ana' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Incomplete Ana' })).toBeDisabled();
});
it('retries loading volunteers and keeps a failed decision available for retry', async () => {
  jest.mocked(listOpportunityVolunteers).mockRejectedValueOnce(new Error('offline'));
  await open();
  await fireEvent.press(await screen.findByRole('button', { name: 'Retry volunteers' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Complete Ana' }));
  jest.mocked(completeSignup).mockRejectedValueOnce(new Error('offline'));
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm completion' }));
  expect(await screen.findByText('Unable to update volunteer. Please try again.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm completion' }));
  expect(await screen.findByText('Completed')).toBeOnTheScreen();
});
it('shows an empty volunteer section and confirms deletion on the detail page', async () => {
  jest.mocked(listMyOpportunities).mockResolvedValue({ opportunities: [{ ...item, deletable: true }], nextBefore: null });
  jest.mocked(listOpportunityVolunteers).mockResolvedValue([]);
  await open();
  expect(await screen.findByText('No volunteers have signed up yet.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Delete opportunity' }));
  expect(deleteOpportunity).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm delete' }));
  expect(deleteOpportunity).toHaveBeenCalledWith('opp-1');
  expect(await screen.findByText('Dashboard')).toBeOnTheScreen();
});
it('stops and restarts signups from the detail page', async () => {
  jest.mocked(listMyOpportunities).mockResolvedValue({ opportunities: [{ ...item, ended: false }], nextBefore: null });
  jest.mocked(setAcceptingVolunteers).mockResolvedValue({ ...item, ended: false, status: 'not_accepting_volunteers' });
  await open();
  await fireEvent.press(screen.getByRole('button', { name: 'Stop accepting volunteers' }));
  expect(setAcceptingVolunteers).toHaveBeenCalledWith('opp-1', false);
  expect(await screen.findByRole('button', { name: 'Start accepting volunteers' })).toBeEnabled();
});
