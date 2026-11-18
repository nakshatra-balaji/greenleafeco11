import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import AdminFarmBadgesScreen from '@/app/(app)/(admin)/admin-farm-badges';
import type { AdminFarmBadge, BadgeStatusChange } from '@/services/admin-service';
import { badgeActions, badgeActionNotice } from '@/utils/admin-farm-badges';

// Admin and volunteering plan entry 9.2 (iteration plan 4C): a farm's badges,
// opened from the Users tab, with Expire early and Revoke, each needing a
// reason, and each badge's history.

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const FARM_ID = '0f8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a34';
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({ farm: FARM_ID, name: 'Sun Valley Farm' }),
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual('react').useEffect(effect, [effect]),
}));

const mockListFarmBadges = jest.fn();
const mockListHistory = jest.fn();
const mockExpire = jest.fn();
const mockRevoke = jest.fn();
jest.mock('@/services/admin-service', () => ({
  ...jest.requireActual('@/services/admin-service'),
  listFarmBadges: (...args: unknown[]) => mockListFarmBadges(...args),
  listBadgeStatusHistory: (...args: unknown[]) => mockListHistory(...args),
  expireBadge: (...args: unknown[]) => mockExpire(...args),
  revokeBadge: (...args: unknown[]) => mockRevoke(...args),
}));

function badge(extra: Partial<AdminFarmBadge>): AdminFarmBadge {
  return {
    publicId: 'b-valid', badgeType: 'Soil Health', status: 'valid',
    grantedAt: '2026-10-08T12:00:00Z', expiresAt: '2027-10-08T12:00:00Z', revokedAt: null, revokedReason: null, ...extra,
  };
}

const valid = badge({});
const expired = badge({ publicId: 'b-expired', badgeType: 'Water Stewardship', status: 'expired', expiresAt: '2026-11-10T12:00:00Z' });
const revoked = badge({ publicId: 'b-revoked', badgeType: 'Biodiversity', status: 'revoked', revokedAt: '2026-11-12T12:00:00Z', revokedReason: 'Evidence was found to be copied.' });
const change: BadgeStatusChange = {
  id: 'c1', from: 'valid', to: 'revoked', reason: 'Evidence was found to be copied.', effectiveAt: '2026-11-12T12:00:00Z', changedBy: 'James Carter',
};

beforeEach(() => {
  jest.clearAllMocks();
  mockListFarmBadges.mockResolvedValue([valid, expired, revoked]);
  mockListHistory.mockImplementation(async (id: string) => (id === 'b-revoked' ? [change] : []));
  mockExpire.mockResolvedValue(undefined);
  mockRevoke.mockResolvedValue(undefined);
});

async function open() {
  await render(<AdminFarmBadgesScreen />);
  await screen.findByText('Soil Health');
}

describe('a farm\'s badges', () => {
  it('lists each badge with its status and dates, and asks for history only where there can be some', async () => {
    await open();
    expect(mockListFarmBadges).toHaveBeenCalledWith(FARM_ID);
    expect(screen.getByText('Sun Valley Farm')).toBeOnTheScreen();
    for (const label of ['Valid', 'Expired', 'Revoked']) expect(screen.getByText(label)).toBeOnTheScreen();
    expect(screen.getByText(/Issued Oct 8, 2026 · Expires Oct 8, 2027/)).toBeOnTheScreen();
    expect(screen.getByText(/Revoked Nov 12, 2026/)).toBeOnTheScreen();
    expect(mockListHistory.mock.calls.map(([id]) => id).sort()).toEqual(['b-expired', 'b-revoked']);
    expect(screen.getByText('Revoked · Nov 12, 2026 · by James Carter')).toBeOnTheScreen();
    // In the history, so not repeated as a separate reason.
    expect(screen.getByText('Evidence was found to be copied.')).toBeOnTheScreen();
    expect(screen.queryByText(/^Reason:/)).toBeNull();
    expect(screen.getByRole('tab', { name: 'Users' })).toBeSelected();
  });

  it('shows the reason of a revocation from before the history was kept', async () => {
    mockListHistory.mockResolvedValue([]);
    await open();
    expect(screen.getByText('Reason: Evidence was found to be copied.')).toBeOnTheScreen();
  });

  it('offers what the database allows: no menu on a revoked badge', async () => {
    await open();
    expect(screen.getByRole('button', { name: 'Actions for the Soil Health badge' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Actions for the Water Stewardship badge' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Actions for the Biodiversity badge' })).toBeNull();
    expect(badgeActions(valid).map((action) => action.label)).toEqual(['Expire early', 'Revoke badge']);
    expect(badgeActions(expired).map((action) => action.label)).toEqual(['Revoke badge']);
    expect(badgeActions(revoked)).toEqual([]);
  });

  it('expires a badge early only with a reason, then says so and reloads', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Actions for the Soil Health badge' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Expire early' }));
    expect(screen.getByText(/will verify as expired from now. The farm must submit evidence again/)).toBeOnTheScreen();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Expire early' }).at(-1)!);
    expect(screen.getByText('Give a reason.')).toBeOnTheScreen();
    expect(mockExpire).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Reason'), '  Practice no longer in use.  ');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Expire early' }).at(-1)!);
    expect(mockExpire).toHaveBeenCalledWith('b-valid', 'Practice no longer in use.');
    expect(await screen.findByText('The Soil Health badge was expired early.')).toBeOnTheScreen();
    await waitFor(() => expect(mockListFarmBadges).toHaveBeenCalledTimes(2));
  });

  it('revokes an expired badge', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Actions for the Water Stewardship badge' }));
    expect(screen.queryByRole('button', { name: 'Expire early' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Revoke badge' }));
    await fireEvent.changeText(screen.getByLabelText('Reason'), 'Fraudulent evidence.');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Revoke badge' }).at(-1)!);
    expect(mockRevoke).toHaveBeenCalledWith('b-expired', 'Fraudulent evidence.');
    expect(await screen.findByText('The Water Stewardship badge was revoked.')).toBeOnTheScreen();
  });

  it('keeps the confirm step open with the database\'s reason when it\'s refused, and Cancel closes it', async () => {
    mockRevoke.mockRejectedValueOnce({ code: 'INVALID_STATE_TRANSITION', message: 'This badge is already revoked.', retryable: false });
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Actions for the Soil Health badge' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Revoke badge' }));
    await fireEvent.changeText(screen.getByLabelText('Reason'), 'Duplicate.');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Revoke badge' }).at(-1)!);
    expect(await screen.findByText('This badge is already revoked.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByLabelText('Reason')).toBeNull();
    expect(mockListFarmBadges).toHaveBeenCalledTimes(1);
  });

  it('shows a failed load with Try again, and a farm with no badges', async () => {
    mockListFarmBadges.mockRejectedValueOnce({ code: 'FORBIDDEN', message: 'You do not have permission to perform this action.', retryable: false })
      .mockResolvedValueOnce([]);
    await render(<AdminFarmBadgesScreen />);
    expect(await screen.findByText('You do not have permission to perform this action.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('This farm hasn’t earned a badge yet.')).toBeOnTheScreen();
  });

  it('goes back to the Users tab, from the link and the bottom bar', async () => {
    await open();
    await fireEvent.press(screen.getByRole('link', { name: '‹ Back to users' }));
    await fireEvent.press(within(screen.getByLabelText('Main navigation')).getByRole('tab', { name: 'Users' }));
    expect(mockRouter.back).toHaveBeenCalledTimes(2);
  });

  it('words each notice', () => {
    expect(badgeActionNotice('revoke', valid)).toBe('The Soil Health badge was revoked.');
  });
});
