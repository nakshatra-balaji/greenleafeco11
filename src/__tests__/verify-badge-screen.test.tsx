import { Text } from 'react-native';
import { act, fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import VerifyBadgeScreen from '@/app/verify-badge';
import { formatDate } from '@/components/evidence-ui';
import { getBadgeApprovals, verifyBadge, type BadgeVerification } from '@/services/badge-service';

let mockFarmSignedIn = false;
jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => mockFarmSignedIn
    ? { status: 'signedIn', profile: { role: 'farm' }, farm: { setup_at: '2026-11-10' } }
    : { status: 'signedOut', farm: null },
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/services/badge-service', () => ({ verifyBadge: jest.fn(), getBadgeApprovals: jest.fn() }));

const ID = '0b8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a34';
const NOT_FOUND = 'Badge not found. Check the ID and try again.';

function badge(overrides: Partial<BadgeVerification> = {}): BadgeVerification {
  return {
    publicId: ID,
    status: 'valid',
    badgeType: 'Soil Health',
    grantedAt: '2026-11-12T12:00:00Z',
    expiresAt: '2027-11-12T12:00:00Z',
    revokedAt: null,
    farm: { name: 'Maple Farm', city: 'Salinas', state: 'California' },
    criteria: [{ name: 'Soil testing', version: 2 }, { name: 'Compost use', version: 1 }],
    ...overrides,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

function open(url = '/verify-badge') {
  return renderRouter({
    'verify-badge': VerifyBadgeScreen,
    'submit-evidence': () => <Text>Badge page</Text>,
    home: () => <Text>Home</Text>,
  }, { initialUrl: url });
}

async function lookUp(id: string) {
  await fireEvent.changeText(screen.getByLabelText('Badge ID'), id);
  await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
}

beforeEach(() => {
  mockFarmSignedIn = false;
  jest.mocked(verifyBadge).mockReset().mockResolvedValue(badge());
  jest.mocked(getBadgeApprovals).mockReset().mockResolvedValue([]);
});

it('shows a valid badge with its farm, dates, and criteria', async () => {
  await open();
  await lookUp(ID);

  expect(screen.queryByRole('tablist')).toBeNull();
  expect(await screen.findByRole('header', { name: 'Valid' })).toBeOnTheScreen();
  expect(verifyBadge).toHaveBeenCalledWith(ID);
  for (const text of ['Maple Farm', 'Salinas, California', 'Soil Health', ID, formatDate('2026-11-12T12:00:00Z'), formatDate('2027-11-12T12:00:00Z')]) {
    expect(screen.getByText(text)).toBeOnTheScreen();
  }
  expect(screen.getByText('Valid until')).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Verified criteria' })).toBeOnTheScreen();
  expect(screen.getByText('Soil testing')).toBeOnTheScreen();
  expect(screen.getByText('Compost use')).toBeOnTheScreen();
  // A real result isn't labeled a sample, and nothing calls it inactive.
  expect(screen.queryByText('Design preview · sample badge, not a verification result')).toBeNull();
  expect(screen.queryByText('Badge inactive')).toBeNull();
  // Only a farm looking at its own badge gets the link to its criteria.
  expect(screen.queryByRole('button', { name: 'View criteria and submissions' })).toBeNull();
});

it('shows an expired badge as inactive, and leaves out a location the farm has not given', async () => {
  jest.mocked(verifyBadge).mockResolvedValue(badge({
    status: 'expired', grantedAt: '2025-10-12T12:00:00Z', expiresAt: '2026-10-12T12:00:00Z',
    farm: { name: 'Maple Farm', city: null, state: null },
  }));
  await open();
  await lookUp(ID);

  expect(await screen.findByRole('header', { name: 'Expired' })).toBeOnTheScreen();
  expect(screen.getByText('Badge inactive')).toBeOnTheScreen();
  expect(screen.getByText(`This badge expired on ${formatDate('2026-10-12T12:00:00Z')} and is no longer active.`)).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Criteria it was issued for' })).toBeOnTheScreen();
  expect(screen.getByText('Soil testing')).toBeOnTheScreen();
  expect(screen.queryByText('Location')).toBeNull();
  expect(screen.queryByRole('header', { name: 'Valid' })).toBeNull();
});

it('shows a revoked badge with the date it was revoked', async () => {
  jest.mocked(verifyBadge).mockResolvedValue(badge({ status: 'revoked', revokedAt: '2026-12-01T12:00:00Z' }));
  await open();
  await lookUp(ID);

  expect(await screen.findByRole('header', { name: 'Revoked' })).toBeOnTheScreen();
  expect(screen.getByText('Badge revoked')).toBeOnTheScreen();
  expect(screen.getByText(`This badge was revoked on ${formatDate('2026-12-01T12:00:00Z')} and is no longer active.`)).toBeOnTheScreen();
  // The expiry date would suggest the badge still counts.
  expect(screen.queryByText('Valid until')).toBeNull();
  expect(screen.queryByRole('header', { name: 'Verified criteria' })).toBeNull();
});

it('reports a badge that is not found, and clears the error when the ID changes', async () => {
  jest.mocked(verifyBadge).mockResolvedValue(null);
  await open();
  await lookUp(ID);

  expect(await screen.findByRole('alert')).toHaveTextContent(NOT_FOUND);
  expect(screen.queryByText('BADGE STATUS')).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Badge ID'), 'another-id');
  expect(screen.queryByRole('alert')).toBeNull();
});

it('reports an ID that is blank or is not a badge ID', async () => {
  const message = "That doesn't look like a badge ID. Check it and try again.";
  jest.mocked(verifyBadge)
    .mockRejectedValueOnce({ code: 'VALIDATION_FAILED', message: 'Enter a badge ID.', fieldErrors: { badgeId: 'Enter a badge ID.' }, retryable: false })
    .mockRejectedValueOnce({ code: 'VALIDATION_FAILED', message, fieldErrors: { badgeId: message }, retryable: false });
  await open();

  await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Enter a badge ID.');
  await lookUp('GL-CC-2026-0184');
  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  expect(screen.queryByText('BADGE STATUS')).toBeNull();
});

it('reports a failed lookup without calling the badge missing, and can try again', async () => {
  jest.mocked(verifyBadge)
    .mockRejectedValueOnce({ code: 'UNAVAILABLE', message: 'Unable to connect. Check your connection and try again.', retryable: true })
    .mockResolvedValue(badge());
  await open();
  await lookUp(ID);

  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to connect. Check your connection and try again.');
  expect(screen.queryByText(NOT_FOUND)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
  expect(await screen.findByRole('header', { name: 'Valid' })).toBeOnTheScreen();
});

it('looks a badge up once while the answer is on its way', async () => {
  const pending = deferred<BadgeVerification | null>();
  jest.mocked(verifyBadge).mockReturnValue(pending.promise);
  await open();
  await lookUp(ID);

  const button = screen.getByRole('button', { name: 'Verifying…' });
  expect(button).toBeDisabled();
  await fireEvent.press(button);
  expect(verifyBadge).toHaveBeenCalledTimes(1);
  await act(async () => { pending.resolve(badge()); });
  expect(await screen.findByRole('header', { name: 'Valid' })).toBeOnTheScreen();
});

it('drops the answer for an ID that was changed while it was looked up', async () => {
  const pending = deferred<BadgeVerification | null>();
  jest.mocked(verifyBadge).mockReturnValue(pending.promise);
  await open();
  await lookUp(ID);
  await fireEvent.changeText(screen.getByLabelText('Badge ID'), 'something else');
  await act(async () => { pending.resolve(badge()); });

  expect(screen.queryByText('BADGE STATUS')).toBeNull();
  expect(screen.getByRole('button', { name: 'Verify' })).toBeEnabled();
});

it('verifies a linked badge as the page opens, then starts over with an empty form', async () => {
  await open(`/verify-badge?id=${ID}`);

  expect(await screen.findByRole('header', { name: 'Valid' })).toBeOnTheScreen();
  expect(verifyBadge).toHaveBeenCalledTimes(1);
  expect(verifyBadge).toHaveBeenCalledWith(ID);
  await fireEvent.press(screen.getByRole('button', { name: 'Verify another badge' }));
  expect(screen.getByLabelText('Badge ID')).toHaveProp('value', '');
  expect(screen.getByRole('button', { name: 'Verify' })).toBeEnabled();
  expect(verifyBadge).toHaveBeenCalledTimes(1);
});

it('keeps the linked ID in the form when its badge is not found', async () => {
  jest.mocked(verifyBadge).mockResolvedValue(null);
  await open(`/verify-badge?id=${ID}`);

  expect(await screen.findByRole('alert')).toHaveTextContent(NOT_FOUND);
  expect(screen.getByLabelText('Badge ID')).toHaveProp('value', ID);
});

it('links a farm from its own badge to the badge’s criteria', async () => {
  const router = open(`/verify-badge?id=${ID}&audience=farm&source=earned&badge=type-soil`);
  await router;

  expect(await screen.findByRole('header', { name: 'Valid' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'View criteria and submissions' }));
  expect(await screen.findByText('Badge page')).toBeOnTheScreen();
  expect(router.getPathname()).toBe('/submit-evidence');
  expect(router.getSearchParams()).toEqual({ badge: 'type-soil' });
});

it('shows the farm who approved each criterion of its own badge', async () => {
  jest.mocked(verifyBadge).mockResolvedValue(badge());
  jest.mocked(getBadgeApprovals).mockResolvedValue([
    { criterionId: 'c1', criterionName: 'Soil testing', criteriaVersion: 2, approvedAt: '2026-11-10T12:00:00Z', reviewerName: 'Rita Reviewer' },
    { criterionId: 'c2', criterionName: 'Compost use', criteriaVersion: 1, approvedAt: '2026-11-12T12:00:00Z', reviewerName: 'Sam Reviewer' },
  ]);
  await open(`/verify-badge?id=${ID}&audience=farm&source=earned&badge=type-soil`);

  expect(await screen.findByRole('header', { name: 'Approved by' })).toBeOnTheScreen();
  expect(screen.getByText(`Soil testing: Rita Reviewer, ${formatDate('2026-11-10T12:00:00Z')}`)).toBeOnTheScreen();
  expect(screen.getByText(`Compost use: Sam Reviewer, ${formatDate('2026-11-12T12:00:00Z')}`)).toBeOnTheScreen();
  expect(screen.getByText("Only your farm sees reviewers' names.")).toBeOnTheScreen();
  expect(getBadgeApprovals).toHaveBeenCalledWith(ID);
});

it('never asks for reviewers on public verification', async () => {
  jest.mocked(verifyBadge).mockResolvedValue(badge());
  await open(`/verify-badge?id=${ID}`);
  expect(await screen.findByRole('header', { name: 'Valid' })).toBeOnTheScreen();
  expect(getBadgeApprovals).not.toHaveBeenCalled();
  expect(screen.queryByText('Approved by')).toBeNull();
});

it('shows the farm its badge without reviewers if they can\'t load', async () => {
  jest.mocked(verifyBadge).mockResolvedValue(badge());
  jest.mocked(getBadgeApprovals).mockRejectedValue({ code: 'FORBIDDEN', message: 'No', retryable: false });
  await open(`/verify-badge?id=${ID}&audience=farm`);
  expect(await screen.findByRole('header', { name: 'Valid' })).toBeOnTheScreen();
  expect(screen.queryByText('Approved by')).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
});

it('offers manual badge lookup without a scanner or sample results', async () => {
  await open();

  expect(screen.queryByRole('button', { name: 'Scan badge QR code' })).toBeNull();
  expect(screen.queryByRole('button', { name: /^Preview / })).toBeNull();
  expect(verifyBadge).not.toHaveBeenCalled();
});

it('shows the Badges tab’s sample badge only as a labeled sample', async () => {
  await open('/verify-badge?preview=valid&practice=soil-health&audience=farm&source=earned');

  expect(screen.getByRole('header', { name: 'Valid' })).toBeOnTheScreen();
  expect(screen.getByText('Design preview · sample badge, not a verification result')).toBeOnTheScreen();
  expect(screen.getByText('Soil Health')).toBeOnTheScreen();
  expect(screen.getByText('Sample · soil-health')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'View criteria and submissions' })).toBeNull();
  expect(verifyBadge).not.toHaveBeenCalled();
});

it('keeps farm navigation on a public verification link when a farm is signed in', async () => {
  mockFarmSignedIn = true;
  const router = renderRouter({
    'verify-badge': VerifyBadgeScreen,
    home: () => <Text>Home</Text>,
  }, { initialUrl: '/verify-badge' });
  await router;

  expect(screen.getByRole('tab', { name: 'Badges', selected: true })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('tab', { name: 'Farm settings' }));
  expect(router.getPathname()).toBe('/home');
  expect(router.getSearchParams()).toEqual({ tab: 'Farm settings' });
});
