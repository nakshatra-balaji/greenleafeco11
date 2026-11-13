import { Text } from 'react-native';
import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import VerifyBadgeScreen from '@/app/verify-badge';
import HomeScreen from '@/app/(app)/home';
import CreateOpportunityScreen from '@/app/(app)/(farm)/create-opportunity';
import SubmitEvidenceScreen from '@/app/(app)/(farm)/submit-evidence';

let mockApproved = true;
beforeEach(() => { mockApproved = true; });

jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({
  farm: { farm_name: 'Maple Farm', approval_status: mockApproved },
  profile: { name: 'Ana', role: 'farm' },
  signOut: jest.fn(),
}) }));

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

jest.mock('@/services/product-service', () => ({
  ...jest.requireActual('@/services/product-service'),
  listMyProducts: jest.fn(() => Promise.resolve([])),
}));

// The live evidence rows and screens are tested in evidence-live.test.tsx.
jest.mock('@/services/evidence-service', () => ({
  ...jest.requireActual('@/services/evidence-service'),
  listMySubmissions: jest.fn(() => Promise.resolve([])),
}));

it('opens the farm forms and shows honest empty states', async () => {
  await renderRouter({ home: HomeScreen, 'create-opportunity': CreateOpportunityScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: '/home' });
  expect(await screen.findByText('Maple Farm')).toBeOnTheScreen();
  expect(await screen.findByText('No evidence submissions yet.')).toBeOnTheScreen();
  expect(await screen.findByText('No products yet')).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Badge Evidence Status' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Explore badges' }));
  expect(screen.getByRole('tab', { name: 'Badges', selected: true })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'View criteria for Soil Health' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Submit evidence for Soil Testing' }));
  expect(await screen.findByRole('button', { name: 'Continue' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Browse PDF' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Back to dashboard' }));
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
  expect(screen.getByRole('tab', { name: 'Farm settings', selected: true })).toHaveStyle({ backgroundColor: '#0F2318' });
  expect(screen.getByRole('tab', { name: 'Home', selected: false })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Back to dashboard' })).toBeNull();
  await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
  expect(screen.getByText('Maple Farm')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
  expect(screen.getByRole('tab', { name: 'Home', selected: true })).toHaveStyle({ backgroundColor: '#0F2318' });
  expect(screen.getByRole('tab', { name: 'Farm settings', selected: false })).toBeOnTheScreen();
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
  await fireEvent.press(screen.getByRole('button', { name: 'View criteria for Water Care' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Submit evidence for Water Care' }));
  expect(await screen.findByRole('button', { name: 'Continue' })).toBeEnabled();
});

it('opens the matching valid badge from an earned sample badge', async () => {
  await renderRouter({ home: HomeScreen, 'verify-badge': VerifyBadgeScreen }, { initialUrl: '/home' });
  await fireEvent.press(await screen.findByRole('tab', { name: 'Badges' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Preview sample badges' }));
  await fireEvent.press(screen.getByRole('button', { name: 'View valid badge for Soil Health' }));
  expect(screen.getByRole('header', { name: 'Valid' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Back to badges' })).toBeOnTheScreen();
  expect(screen.getByText('Soil Health')).toBeOnTheScreen();
  expect(screen.getByText('Design preview · sample badge, not a verification result')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Verify another badge' }));
  expect(screen.getByRole('button', { name: 'Verify' })).toBeOnTheScreen();
});

it('opens read-only submission details when checking Keep growing status', async () => {
  await renderRouter({ home: HomeScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: '/home' });
  await fireEvent.press(await screen.findByRole('tab', { name: 'Badges' }));
  expect(screen.queryByRole('button', { name: 'Check submission status for Water Care' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Preview sample badges' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Check submission status for Water Care' }));
  expect(screen.getByRole('header', { name: 'Submission details' })).toBeOnTheScreen();
  expect(screen.getByText('Water Care')).toBeOnTheScreen();
  expect(screen.getByText('◷ Pending review')).toBeOnTheScreen();
  expect(screen.getByLabelText('How you conserve water')).toHaveProp('editable', false);
  expect(screen.queryByLabelText('Farmer practice statement')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Back to dashboard' }));
  expect(screen.getByRole('tab', { name: 'Badges', selected: true })).toBeOnTheScreen();
});

it('returns from a badge evidence preview to the Badges tab', async () => {
  await renderRouter({ home: HomeScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: '/home' });
  await fireEvent.press(await screen.findByRole('tab', { name: 'Badges' }));
  await fireEvent.press(screen.getByRole('button', { name: 'View criteria for Soil Health' }));
  expect(await screen.findByRole('header', { name: 'Soil Health' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Submit for review' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Submit evidence for Soil Testing' }));
  expect(await screen.findByRole('button', { name: 'Continue' })).toBeEnabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Back to dashboard' }));
  expect(screen.getByRole('button', { name: 'Submit evidence for Habitat for Wildlife' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Back to dashboard' }));
  expect(await screen.findByRole('tab', { name: 'Badges', selected: true })).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Earned badges' })).toBeOnTheScreen();
});

it('opens criterion selection from Badges and returns to the same tab', async () => {
  await renderRouter({ home: HomeScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: '/home' });
  await fireEvent.press(await screen.findByRole('tab', { name: 'Badges' }));
  expect(screen.queryByRole('button', { name: 'Choose a criterion' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'View criteria for Soil Health' }));
  expect(await screen.findByRole('header', { name: 'Soil Health' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Back to dashboard' }));
  expect(await screen.findByRole('tab', { name: 'Badges', selected: true })).toBeOnTheScreen();
});

it('falls back to Badges when the picker is opened without navigation history', async () => {
  await renderRouter({ home: HomeScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: '/submit-evidence?practice=soil-health' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Back to dashboard' }));
  expect(await screen.findByRole('tab', { name: 'Badges', selected: true })).toBeOnTheScreen();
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
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByRole('button', { name: 'Resubmit for review' })).toBeDisabled();
});

it.each([
  ['Soil Health', 'Soil Testing'], ['Cover Cropping', 'Cover Cropping'],
  ['No-Till', 'Reduced Tillage'], ['Water Care', 'Water Care'],
  ['Biodiversity', 'Habitat for Wildlife'], ['Community', 'Volunteer Participation'],
])('opens criteria before evidence from %s', async (practice, criterion) => {
  await renderRouter({ home: HomeScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: '/home' });
  await fireEvent.press(await screen.findByRole('tab', { name: 'Badges' }));
  await fireEvent.press(screen.getByRole('button', { name: `View criteria for ${practice}` }));
  expect((await screen.findAllByRole('header', { name: practice }))[0]).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Submit for review' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: `Submit evidence for ${criterion}` }));
  expect(await screen.findByRole('header', { name: criterion })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Back to dashboard' })).toBeOnTheScreen();
  expect(screen.getByText('Screen preview • Sample evidence only. Nothing is uploaded, sent, or saved.')).toBeOnTheScreen();
});

it.each([
  ['Water Care', ['Water Care', 'Efficient Irrigation'], 'Water Use Monitoring'],
  ['Biodiversity', ['Habitat for Wildlife'], 'Pollinator Planting'],
  ['Community', [], 'Volunteer Participation'],
] as const)('marks existing submitted criteria complete for the %s sample', async (badge, submitted, available) => {
  await renderRouter({ home: HomeScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: '/home' });
  await fireEvent.press(screen.getByRole('tab', { name: 'Badges' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Preview sample badges' }));
  await fireEvent.press(screen.getByRole('button', { name: `View criteria for ${badge}` }));
  for (const criterion of submitted) {
    expect(screen.getByLabelText(`Evidence submitted for ${criterion}`)).toHaveTextContent('Complete • Submitted for review');
    expect(screen.queryByRole('button', { name: `Submit evidence for ${criterion}` })).toBeNull();
    expect(screen.getByRole('button', { name: `View submission for ${criterion}` })).toBeOnTheScreen();
  }
  expect(screen.getByRole('button', { name: `Submit evidence for ${available}` })).toBeEnabled();
  if (submitted.length) {
    await fireEvent.press(screen.getByRole('button', { name: `View submission for ${submitted[0]}` }));
    expect(screen.getByRole('header', { name: 'Submission details' })).toBeOnTheScreen();
    expect(screen.getByText('◷ Pending review')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  }
});


it('updates opportunity preview options and opens Settings from its navigation', async () => {
  await renderRouter({ 'create-opportunity': CreateOpportunityScreen, home: HomeScreen }, { initialUrl: '/create-opportunity' });
  await fireEvent.press(screen.getByRole('switch', { name: 'Repeat weekly' }));
  expect(screen.getByRole('switch', { name: 'Repeat weekly', checked: true })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Wheelchair accessible' }));
  expect(screen.getByRole('checkbox', { name: 'Wheelchair accessible', checked: true })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Save as draft' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('tab', { name: 'Farm settings' }));
  expect(await screen.findByRole('tab', { name: 'Farm settings', selected: true })).toBeOnTheScreen();
});


it('shows waiting approval and prevents posting while approval is pending', async () => {
  mockApproved = false;
  await renderRouter({ home: HomeScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: '/home' });
  expect(screen.getByText('Waiting for approval')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: '＋ Post a volunteer opportunity' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('tab', { name: 'Badges' }));
  await fireEvent.press(screen.getByRole('button', { name: 'View criteria for Soil Health' }));
  expect(screen.getByRole('button', { name: 'Submit evidence for Soil Testing' })).toBeDisabled();
});
