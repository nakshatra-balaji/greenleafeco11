import { Text } from 'react-native';
import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import VerifyBadgeScreen from '@/app/verify-badge';
import HomeScreen from '@/app/(app)/home';
import CreateOpportunityScreen from '@/app/(app)/(farm)/create-opportunity';
import SubmitEvidenceScreen from '@/app/(app)/(farm)/submit-evidence';
import type { BadgeCriterionProgress, BadgeIcon, BadgeProgress, FarmBadge } from '@/services/badge-service';
import { getMyBadgeProgress } from '@/services/badge-service';

let mockApproved = true;
beforeEach(() => { mockApproved = true; });

jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({
  farm: { farm_name: 'Maple Farm', time_zone: 'America/New_York', approval_status: mockApproved },
  profile: { name: 'Ana', role: 'farm' },
  signOut: jest.fn(),
}) }));

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

jest.mock('@/services/product-service', () => ({
  ...jest.requireActual('@/services/product-service'),
  listMyProducts: jest.fn(() => Promise.resolve([])),
}));

jest.mock('@/services/volunteer-service', () => ({ listMyOpportunities: jest.fn(() => Promise.resolve({ opportunities: [], nextBefore: null })) }));

jest.mock('@/services/token-service', () => ({
  listFarmRedemptions: jest.fn(() => Promise.resolve({ redemptions: [], nextBefore: null })),
  markRedemptionHandedOver: jest.fn(),
}));

jest.mock('@/services/badge-service', () => ({ getMyBadgeProgress: jest.fn() }));

// The farm's badge records: Soil Health is held, Cover Cropping and
// Biodiversity are under way, Water Care has expired, and No-Till and
// Community have no criteria yet.
function progress(
  id: string, name: string, icon: BadgeIcon,
  standing: [BadgeCriterionProgress['status'], boolean, string | null][], badge: FarmBadge | null = null,
): BadgeProgress {
  const criteria = standing.map(([status, approved, submissionId], index) => ({ id: `${id}-c${index}`, name: `${name} ${index + 1}`, status, approved, submissionId }));
  return {
    badgeType: { id, name, description: `About ${name}.`, icon, position: 0, durationMonths: 12 },
    criteria, badge, earned: badge?.status === 'valid',
    approvedCount: criteria.filter((item) => item.approved).length, totalCount: criteria.length,
  };
}
const badgeRecords: BadgeProgress[] = [
  progress('type-soil', 'Soil Health', 'soil', [['approved', true, 'sub-1']],
    { publicId: '0b8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a34', status: 'valid', grantedAt: '2026-11-12T12:00:00Z', expiresAt: '2027-11-12T12:00:00Z' }),
  progress('type-cover', 'Cover Cropping', 'cover', [['approved', true, 'sub-2'], ['submitted', false, 'sub-5']]),
  progress('type-till', 'No-Till', 'leaf', []),
  progress('type-water', 'Water Care', 'water', [['not_started', false, null]],
    { publicId: '1c9f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a35', status: 'expired', grantedAt: '2025-10-12T12:00:00Z', expiresAt: '2026-10-12T12:00:00Z' }),
  progress('type-bio', 'Biodiversity', 'flower', [['submitted', false, 'sub-6'], ['submitted', false, 'sub-7']]),
  progress('type-community', 'Community', 'community', []),
];
beforeEach(() => { jest.mocked(getMyBadgeProgress).mockReset().mockResolvedValue(badgeRecords); });

const BadgePageStub = () => <Text>Badge page</Text>;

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
  expect(await screen.findByText('Nothing waiting for pickup')).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Evidence status' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Explore badges' }));
  expect(screen.getByRole('tab', { name: 'Badges', selected: true })).toBeOnTheScreen();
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

it('opens Farm settings and keeps sign-out in Account details', async () => {
  await renderRouter({ home: HomeScreen }, { initialUrl: '/home' });
  // The settings form itself is tested in farm-settings.test.tsx.
  await fireEvent.press(await screen.findByRole('tab', { name: 'Farm settings' }));
  expect(screen.getByRole('header', { name: 'Farm settings' })).toBeOnTheScreen();
  // The selected tab now shows the lime radial (wundergrow nav), not a forest fill.
  expect(screen.getByRole('tab', { name: 'Farm settings', selected: true })).toBeOnTheScreen();
  expect(screen.getByRole('tab', { name: 'Home', selected: false })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Back to dashboard' })).toBeNull();
  await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
  expect(screen.getByText('Maple Farm')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
  expect(screen.getByRole('tab', { name: 'Home', selected: true })).toBeOnTheScreen();
  expect(screen.getByRole('tab', { name: 'Farm settings', selected: false })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Account' }));
  expect(screen.getByRole('header', { name: 'Account details' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeOnTheScreen();
});

it('opens Delete account from Account details', async () => {
  await renderRouter({ home: HomeScreen, 'delete-account': () => <Text>Delete account stub</Text> }, { initialUrl: '/home' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Account' }));
  await fireEvent.press(screen.getByRole('link', { name: 'Delete account' }));
  expect(await screen.findByText('Delete account stub')).toBeOnTheScreen();
});

it('separates sample badge progress from the farm’s records', async () => {
  await renderRouter({ home: HomeScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: '/home' });
  await fireEvent.press(await screen.findByRole('tab', { name: 'Badges' }));
  expect(await screen.findByText('1 of 6 badges earned')).toBeOnTheScreen();
  expect(screen.queryByText('Badge records are not connected yet.')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Preview sample badges' }));
  expect(screen.getByText('3 of 6 badges earned')).toBeOnTheScreen();
  expect(screen.getByText('Sample badge progress · not your farm’s records.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'View valid badge for Cover Cropping' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'View criteria for Water Care' }));
  expect(await screen.findByText('All criteria are required. Sample criteria • Not the live program requirements.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Submit evidence for Water Use Monitoring' }));
  expect(await screen.findByRole('button', { name: 'Continue' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Browse PDF' })).toBeDisabled();
});

it('closes the sample back to the farm’s records', async () => {
  await renderRouter({ home: HomeScreen }, { initialUrl: '/home?tab=Badges' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Preview sample badges' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Close sample' }));
  expect(screen.queryByText('3 of 6 badges earned')).toBeNull();
  expect(screen.getByText('1 of 6 badges earned')).toBeOnTheScreen();
  expect(screen.queryByText('Sample badge progress · not your farm’s records.')).toBeNull();
});

it('shows the farm’s earned and upcoming badges from its records', async () => {
  await renderRouter({ home: HomeScreen }, { initialUrl: '/home?tab=Badges' });

  expect(await screen.findByText('1 of 6 badges earned')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'View your Soil Health badge' })).toHaveTextContent(/Valid until .*2027/);
  expect(screen.getByText('5 to unlock')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'View criteria for Cover Cropping' })).toHaveTextContent(/About Cover Cropping\..*1 of 2 criteria approved/);
  expect(screen.getByRole('button', { name: 'View criteria for Water Care' })).toHaveTextContent(/0 of 1 criteria approved.*Expired .*2026/);
  expect(screen.queryByRole('button', { name: 'All program criteria' })).toBeNull();
  // A badge type with no criteria yet can't be opened.
  expect(screen.getByRole('button', { name: 'No-Till: criteria coming soon' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Community: criteria coming soon' })).toHaveTextContent(/Criteria coming soon/);
  expect(screen.queryByRole('button', { name: 'Check submission status for Water Care' })).toBeNull();
});

it('opens an earned badge’s verification result, by its public ID', async () => {
  const router = renderRouter({ home: HomeScreen, 'verify-badge': () => <Text>Verification result</Text> }, { initialUrl: '/home?tab=Badges' });
  await router;
  await fireEvent.press(await screen.findByRole('button', { name: 'View your Soil Health badge' }));

  expect(await screen.findByText('Verification result')).toBeOnTheScreen();
  expect(router.getPathname()).toBe('/verify-badge');
  expect(router.getSearchParams()).toEqual({ id: '0b8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a34', audience: 'farm', source: 'earned', badge: 'type-soil' });
});

it.each([
  ['View criteria for Cover Cropping', { badge: 'type-cover' }],
  // One submission waiting opens it; two open the badge's page.
  ['Check submission status for Cover Cropping', { submission: 'sub-5' }],
  ['Check submission status for Biodiversity', { badge: 'type-bio' }],
])('opens the right page from %s', async (button, params) => {
  const router = renderRouter({ home: HomeScreen, 'submit-evidence': BadgePageStub }, { initialUrl: '/home?tab=Badges' });
  await router;
  await fireEvent.press(await screen.findByRole('button', { name: button }));

  expect(await screen.findByText('Badge page')).toBeOnTheScreen();
  expect(router.getPathname()).toBe('/submit-evidence');
  expect(router.getSearchParams()).toEqual(params);
});

it('fills in the dashboard row for the badges the farm holds', async () => {
  await renderRouter({ home: HomeScreen }, { initialUrl: '/home' });

  expect(await screen.findByLabelText('Soil Health: badge earned')).toBeOnTheScreen();
  // An expired badge isn't held.
  expect(screen.getByLabelText('Water Care: not earned yet')).toBeOnTheScreen();
  expect(screen.getAllByLabelText(/: not earned yet$/)).toHaveLength(5);
  await fireEvent.press(screen.getByRole('button', { name: 'Preview sample dashboard' }));
  expect(screen.getAllByLabelText(/: badge earned$/)).toHaveLength(3);
});

it('shows a badge load failure with retry, and no made-up badge row meanwhile', async () => {
  jest.mocked(getMyBadgeProgress)
    .mockRejectedValueOnce({ code: 'UNAVAILABLE', message: 'Unable to connect. Check your connection and try again.', retryable: true })
    .mockResolvedValue(badgeRecords);
  await renderRouter({ home: HomeScreen }, { initialUrl: '/home' });

  // Badge types can be added or renamed, so no stand-in names show.
  expect(await screen.findByText('Your badges couldn’t be loaded. Open the Badges tab to try again.')).toBeOnTheScreen();
  expect(screen.queryAllByLabelText(/: (not earned yet|badge earned)$/)).toHaveLength(0);
  await fireEvent.press(screen.getByRole('tab', { name: 'Badges' }));
  expect(await screen.findByText('Unable to connect. Check your connection and try again.')).toBeOnTheScreen();
  expect(screen.getByText('Your badge progress')).toBeOnTheScreen();
  expect(screen.queryByRole('header', { name: 'Earned badges' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('1 of 6 badges earned')).toBeOnTheScreen();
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
  await renderRouter({ home: HomeScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: '/submit-evidence?practice=soil-health' });
  expect(await screen.findByRole('header', { name: 'Soil Health' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Submit for review' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Submit evidence for Soil Testing' }));
  expect(await screen.findByRole('button', { name: 'Continue' })).toBeEnabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Back to dashboard' }));
  expect(screen.getByRole('button', { name: 'Submit evidence for Habitat for Wildlife' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Back to dashboard' }));
  expect(await screen.findByRole('tab', { name: 'Badges', selected: true })).toBeOnTheScreen();
  expect(await screen.findByRole('header', { name: 'Earned badges' })).toBeOnTheScreen();
});

it('opens criterion selection from Badges and returns to the same tab', async () => {
  await renderRouter({ home: HomeScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: '/home' });
  await fireEvent.press(await screen.findByRole('tab', { name: 'Badges' }));
  expect(screen.queryByRole('button', { name: 'Choose a criterion' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Preview sample badges' }));
  await fireEvent.press(screen.getByRole('button', { name: 'View criteria for Water Care' }));
  // The sample badge and its first criterion share the name.
  expect((await screen.findAllByRole('header', { name: 'Water Care' }))[0]).toBeOnTheScreen();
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
  ['soil-health', 'Soil Health', 'Soil Testing'], ['cover-cropping', 'Cover Cropping', 'Cover Cropping'],
  ['no-till', 'No-Till', 'Reduced Tillage'], ['water-care', 'Water Care', 'Water Care'],
  ['biodiversity', 'Biodiversity', 'Habitat for Wildlife'], ['community', 'Community', 'Volunteer Participation'],
])('opens criteria before evidence on the %s sample page', async (id, practice, criterion) => {
  await renderRouter({ home: HomeScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: `/submit-evidence?practice=${id}` });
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
  expect(screen.queryByRole('switch', { name: 'Repeat weekly' })).toBeNull();
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Wheelchair accessible' }));
  expect(screen.getByRole('checkbox', { name: 'Wheelchair accessible', checked: true })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Save as draft' })).toBeNull();
  await fireEvent.press(screen.getByRole('tab', { name: 'Farm settings' }));
  expect(await screen.findByRole('tab', { name: 'Farm settings', selected: true })).toBeOnTheScreen();
});


it('shows waiting approval and prevents posting while approval is pending', async () => {
  mockApproved = false;
  await renderRouter({ home: HomeScreen, 'submit-evidence': SubmitEvidenceScreen }, { initialUrl: '/home' });
  expect(screen.getByText('Awaiting approval')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: '＋ Post a volunteer opportunity' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('tab', { name: 'Badges' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Preview sample badges' }));
  await fireEvent.press(screen.getByRole('button', { name: 'View criteria for Water Care' }));
  expect(screen.getByRole('button', { name: 'Submit evidence for Water Use Monitoring' })).toBeDisabled();
});
