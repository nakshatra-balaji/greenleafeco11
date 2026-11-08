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

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

jest.mock('@/services/product-service', () => ({
  ...jest.requireActual('@/services/product-service'),
  listMyProducts: jest.fn(() => Promise.resolve([])),
}));

it('opens the farm forms and shows honest empty states', async () => {
  await renderRouter({ home: HomeScreen, 'create-opportunity': CreateOpportunityScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: '/home' });
  expect(await screen.findByText('Welcome, Maple Farm')).toBeOnTheScreen();
  expect(screen.getByText('No evidence status to display')).toBeOnTheScreen();
  expect(await screen.findByText('No products yet')).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Badge Evidence Status' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Explore badges' }));
  expect(screen.getByRole('tab', { name: 'Badges', selected: true })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Preview evidence for Soil Health' }));
  expect(await screen.findByRole('button', { name: 'Submit for review' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Browse PDF' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Back to dashboard' }));
  expect(await screen.findByRole('tab', { name: 'Badges', selected: true })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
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

it('opens Farm settings with sign-out, and keeps sign-out off Home', async () => {
  await renderRouter({ home: HomeScreen }, { initialUrl: '/home' });
  // The settings form itself is tested in farm-settings.test.tsx.
  await fireEvent.press(await screen.findByRole('tab', { name: 'Farm settings' }));
  expect(screen.getByRole('header', { name: 'Farm settings' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Back to dashboard' })).toBeNull();
  await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
  expect(screen.getByText('Welcome, Maple Farm')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
});

it('separates sample badge progress from the farm’s records', async () => {
  await renderRouter({ home: HomeScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: '/home' });
  await fireEvent.press(await screen.findByRole('tab', { name: 'Badges' }));
  expect(screen.getByText('Badge records are not connected yet.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Preview sample badges' }));
  expect(screen.getByText('3 of 6 badges earned')).toBeOnTheScreen();
  expect(screen.getByText('Sample badge progress · not your farm’s records.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Close sample' }));
  expect(screen.queryByText('3 of 6 badges earned')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Preview evidence for Water Care' }));
  expect(await screen.findByRole('button', { name: 'Submit for review' })).toBeDisabled();
});

it('returns from a badge evidence preview to the Badges tab', async () => {
  await renderRouter({ home: HomeScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: '/home' });
  await fireEvent.press(await screen.findByRole('tab', { name: 'Badges' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Preview evidence for Soil Health' }));
  expect(await screen.findByRole('button', { name: 'Submit for review' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Back to dashboard' }));
  expect(await screen.findByRole('tab', { name: 'Badges', selected: true })).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Earned badges' })).toBeOnTheScreen();
});

it('falls back to Home when a form is opened without navigation history', async () => {
  await renderRouter({ home: HomeScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: '/submit-evidence' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Back to dashboard' }));
  expect(await screen.findByText('Welcome, Maple Farm')).toBeOnTheScreen();
});


it('keeps dashboard examples opt-in and opens the matching evidence state', async () => {
  await renderRouter({ home: HomeScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: '/home' });
  expect(screen.queryByText('Community Garden Workday')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Preview sample dashboard' }));
  expect(screen.getByText('Sample dashboard · not your farm’s records.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Manage Community Garden Workday' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'No-Till Practices — Needs more info' }));
  expect(await screen.findByText('Clarification requested')).toBeOnTheScreen();
  expect(screen.getByLabelText('Farmer practice statement')).toHaveProp('editable', true);
  expect(screen.getByRole('button', { name: 'Resubmit for review' })).toBeDisabled();
});

it.each(['Soil Health', 'Cover Cropping', 'No-Till', 'Water Care', 'Biodiversity', 'Community'])('opens the matching evidence form directly from %s', async practice => {
  await renderRouter({ home: HomeScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: '/home' });
  await fireEvent.press(await screen.findByRole('tab', { name: 'Badges' }));
  await fireEvent.press(screen.getByRole('button', { name: `Preview evidence for ${practice}` }));
  expect(await screen.findByRole('header', { name: `Evidence for ${practice}` })).toBeOnTheScreen();
  expect(screen.queryByText('Choose a criterion')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Back to criterion selection' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Submit for review' })).toBeDisabled();
});
