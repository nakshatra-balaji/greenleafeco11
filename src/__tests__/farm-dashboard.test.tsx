import { Text } from 'react-native';
import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import HomeScreen from '@/app/(app)/home';
import CreateOpportunityScreen from '@/app/(app)/(farm)/create-opportunity';
import SubmitEvidenceScreen from '@/app/(app)/(farm)/submit-evidence';

jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({
  farm: { farm_name: 'Maple Farm' },
  profile: { name: 'Ana', role: 'farm' },
  signOut: jest.fn(),
}) }));

it('opens the farm forms and shows honest empty states', async () => {
  await renderRouter({ home: HomeScreen, 'create-opportunity': CreateOpportunityScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: '/home' });
  expect(await screen.findByText('Welcome, Maple Farm')).toBeOnTheScreen();
  expect(screen.getByText('No evidence status to display')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: '＋ Submit evidence' }));
  expect(await screen.findByRole('button', { name: 'Submit for review' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Upload soil sample photo' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Back to dashboard' }));
  await fireEvent.press(await screen.findByRole('button', { name: '＋ Post a volunteer opportunity' }));
  expect(await screen.findByRole('button', { name: 'Post opportunity' })).toBeDisabled();
});

it('updates the community preview without claiming to publish', async () => {
  await renderRouter({ 'create-opportunity': CreateOpportunityScreen, home: () => <Text>Home</Text> }, { initialUrl: '/create-opportunity' });
  await fireEvent.changeText(await screen.findByLabelText('Activity title'), 'Plant seedlings');
  await fireEvent.changeText(screen.getByLabelText('Volunteer capacity'), '8');
  await fireEvent.changeText(screen.getByLabelText('Activity value'), '15');
  expect(screen.getByText('Plant seedlings')).toBeOnTheScreen();
  expect(screen.getByText('Maple Farm · 8 spots · 15 tokens')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Post opportunity' })).toBeDisabled();
});

it('shows settings from the farm and keeps unsupported actions unavailable', async () => {
  await renderRouter({ home: HomeScreen }, { initialUrl: '/home' });
  await fireEvent.press(await screen.findByRole('tab', { name: 'Farm settings' }));
  expect(screen.getByLabelText('Farm name')).toHaveDisplayValue('Maple Farm');
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  expect(screen.getByRole('switch', { name: 'Public farm profile' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Land area units: Acres (ac)' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Hectares (ha)' }));
  expect(screen.getByRole('button', { name: 'Land area units: Hectares (ha)' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Back to dashboard' }));
  expect(screen.getByText('Welcome, Maple Farm')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
});
