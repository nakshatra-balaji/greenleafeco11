import { fireEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import HomeScreen from '@/app/(app)/home';
import ReviewerCriteriaScreen from '@/app/(app)/(reviewer)/reviewer-criteria';
import ReviewerProfileScreen from '@/app/(app)/(reviewer)/reviewer-profile';
import { listActiveCriteria } from '@/services/criteria-service';
import { listBadgeTypes } from '@/services/badge-service';

jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ profile: { id: 'r', name: 'Reviewer', role: 'reviewer' }, session: { user: { email: 'r@example.com' } } }) }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/services/criteria-service', () => ({ listActiveCriteria: jest.fn() }));
jest.mock('@/services/badge-service', () => ({ listBadgeTypes: jest.fn() }));
const criterion = { id: 'c', name: 'Living roots', badgeTypeId: 'b', description: null, rubric: 'Check coverage', version: 1, fields: [] };
beforeEach(() => {
  jest.mocked(listActiveCriteria).mockReset().mockResolvedValue([criterion]);
  jest.mocked(listBadgeTypes).mockReset().mockResolvedValue([{ id: 'b', name: 'Cover Cropping', description: null, icon: 'cover', position: 0, durationMonths: 12 }]);
});
async function start() {
  await renderRouter({ home: HomeScreen, 'reviewer-criteria': ReviewerCriteriaScreen, 'reviewer-profile': ReviewerProfileScreen }, { initialUrl: '/home' });
}
it('connects both Home entry points, detail, and the account control', async () => {
  await start();
  await fireEvent.press(screen.getByRole('link', { name: 'View criteria rubrics' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'View Living roots' }));
  expect(await screen.findByText('Check coverage')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('link', { name: '‹ All criteria' }));
  expect(await screen.findByRole('button', { name: 'View Living roots' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Open reviewer profile' }));
  expect(await screen.findByText('Your account')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('tab', { name: 'Criteria' }));
  expect(await screen.findByRole('button', { name: 'View Living roots' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
  await fireEvent.press(screen.getByRole('tab', { name: 'Criteria' }));
  expect(await screen.findByRole('button', { name: 'View Living roots' })).toBeOnTheScreen();
});
it('retries a failed service request without exposing backend errors', async () => {
  jest.mocked(listActiveCriteria).mockRejectedValueOnce(new Error('private detail'));
  await start();
  await fireEvent.press(screen.getByRole('tab', { name: 'Criteria' }));
  expect(await screen.findByText('Couldn’t load criteria')).toBeOnTheScreen();
  expect(screen.queryByText('private detail')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'View Living roots' })).toBeOnTheScreen());
});
