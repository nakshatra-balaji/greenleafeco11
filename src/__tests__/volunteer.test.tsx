import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react-native';
import { Linking } from 'react-native';

import CurrentOpportunityScreen from '@/app/(app)/(community)/current-opportunity';
import OpportunityScreen from '@/app/(app)/(community)/opportunity';
import VolunteerScreen from '@/app/(app)/(community)/volunteer';
import { CommunityHomeView } from '@/components/community-home-view';
import { FarmDiscoveryView } from '@/components/farm-discovery-view';
import { CurrentOpportunityView } from '@/components/opportunity-detail-view';
import { VolunteerTabView } from '@/components/volunteer-tab-view';
import { getSampleVolunteering, resetSampleVolunteering, sampleOpportunities } from '@/constants/volunteer-samples';
import { useCurrentOpportunity, useOpportunity } from '@/hooks/use-volunteer';
import { currentStatus, farmToday, opportunityCardLabel, requirementLines, signupStatus, timeRange } from '@/utils/volunteer';

// The community Volunteer screens (GLE-181; plan entry 5.3): the real
// opportunities and signups from the volunteer service, which is mocked, and
// the frames' labeled samples, which development builds keep as previews.

const mockRouter = { navigate: jest.fn(), push: jest.fn(), back: jest.fn(), replace: jest.fn(), setParams: jest.fn(), canGoBack: () => true };
let mockParams: Record<string, string | undefined> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ profile: { name: 'Jordan Lee' } }) }));

const mockFind = jest.fn();
const mockListMySignups = jest.fn();
const mockJoin = jest.fn();
const mockWithdraw = jest.fn();
const mockTerms = jest.fn();
jest.mock('@/services/volunteer-service', () => ({
  findOpportunities: (...args: unknown[]) => mockFind(...args),
  listMySignups: (...args: unknown[]) => mockListMySignups(...args),
  joinOpportunity: (...args: unknown[]) => mockJoin(...args),
  withdrawSignup: (...args: unknown[]) => mockWithdraw(...args),
  getOpportunityTerms: (...args: unknown[]) => mockTerms(...args),
}));
const mockVisit = jest.fn();
jest.mock('@/services/farm-discovery-service', () => ({
  getFarmVisitDetails: (...args: unknown[]) => mockVisit(...args),
}));

// The samples never read the real clock in these tests.
let mockToday = '2026-11-17';
jest.mock('@/utils/volunteer', () => ({ ...jest.requireActual('@/utils/volunteer'), localToday: () => mockToday }));

let mockShowSample = true;
jest.mock('@/constants/role-home', () => ({
  get SHOW_SAMPLE_HOME_DATA() {
    return mockShowSample;
  },
  EVIDENCE_WAITING_DAYS: 5,
}));

const FARM = { publicId: '3c8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a37', name: 'Fern Valley Farm', city: 'Asheville', state: 'NC', timeZone: 'America/New_York' };
const OPP_A = '0a0a0a0a-0000-4000-8000-000000000001';
const OPP_B = '0a0a0a0a-0000-4000-8000-000000000002';
const OPP_C = '0a0a0a0a-0000-4000-8000-000000000003';
const SIGNUP = '5a5a5a5a-0000-4000-8000-000000000001';

// 2:00 PM UTC is 9:00 AM in New York in December.
function found(id: string, title: string, overrides: Record<string, unknown> = {}) {
  return {
    id, title, description: `${title}, together.`, startAt: '2030-12-07T14:00:00Z', endAt: '2030-12-07T17:00:00Z', tokenAmount: 5,
    capacity: 4, spotsLeft: 2, full: false, completionRequirements: 'Bring gloves.\n\nCheck in at the barn.', safetyInfo: 'Closed-toe shoes.',
    accessibilityFeatures: ['outdoor_terrain'], accessibilityInfo: 'Gravel paths.', termsVersion: 3, farm: FARM, mySignupId: null,
    ...overrides,
  };
}

function mySignup(id: string, standing: string, overrides: Record<string, unknown> = {}) {
  return {
    id, status: standing === 'completed' ? 'completed' : standing === 'not_completed' ? 'incomplete' : 'active', standing,
    signedUpAt: '2030-11-01T12:00:00Z', reasonIncomplete: null, tokensEarned: null, termsVersion: 2, termsAcceptedAt: '2030-11-01T12:00:00Z', decidedAt: null,
    opportunity: { id: OPP_A, title: 'Harvest squash', startAt: '2030-12-07T14:00:00Z', endAt: '2030-12-07T17:00:00Z', status: 'accepting_volunteers', tokenAmount: 5, cancelledAt: null, cancelledReason: null },
    farm: { publicId: FARM.publicId, name: FARM.name, city: FARM.city, state: FARM.state, timeZone: FARM.timeZone },
    ...overrides,
  };
}

// The farm's address and contact details, for an open signup (api.md §6.25).
const VISIT = {
  name: FARM.name,
  contactPerson: 'Fern Grower',
  contactPhone: '(828) 555-0142',
  contactEmail: 'fern@valley.test',
  address: { street: '9 Valley Road', city: 'Asheville', state: 'North Carolina', zip: '28801' },
  point: null,
};

const terms = {
  opportunityId: OPP_A, version: 2, startAt: '2030-12-07T14:00:00Z', endAt: '2030-12-07T17:00:00Z', tokenAmount: 5,
  completionRequirements: 'Cut squash.\nStack crates.', safetyInfo: 'Wear gloves.', accessibilityFeatures: ['wheelchair_accessible'], accessibilityInfo: 'Level rows.', createdAt: '2030-11-01T12:00:00Z',
};

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockToday = '2026-11-17';
  mockShowSample = true;
  resetSampleVolunteering();
  mockFind.mockResolvedValue({ opportunities: [found(OPP_B, 'Fence repair'), found(OPP_A, 'Harvest squash', { mySignupId: SIGNUP })], nextAfter: null });
  mockListMySignups.mockResolvedValue({ signups: [mySignup(SIGNUP, 'upcoming')], nextBefore: null });
  mockTerms.mockResolvedValue(terms);
  mockVisit.mockResolvedValue(VISIT);
});

describe('Volunteer tab', () => {
  it("shows the member's signups above the open opportunities they haven't joined", async () => {
    await render(<VolunteerScreen />);

    expect(await screen.findByRole('button', { name: /^Your opportunity, Harvest squash, Fern Valley Farm, Asheville, North Carolina, Saturday, December 7, 9 am to 12 pm, Signed up$/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Fence repair, Fern Valley Farm, .*, 2 spots left$/ })).toBeOnTheScreen();
    // Joined, so it's a card, not listed again.
    expect(screen.getAllByText('Harvest squash')).toHaveLength(1);
    expect(screen.queryByText(/Sample data/)).toBeNull();
    expect(mockFind).toHaveBeenCalledWith({ farmPublicId: undefined });
  });

  it('shows a card for each undecided signup, soonest first, and leaves out decided ones', async () => {
    mockListMySignups.mockResolvedValue({
      signups: [
        mySignup('later', 'upcoming', { opportunity: { ...mySignup('', 'upcoming').opportunity, id: OPP_C, title: 'Plant garlic', startAt: '2030-12-14T14:00:00Z', endAt: '2030-12-14T16:00:00Z' } }),
        mySignup(SIGNUP, 'upcoming'),
        mySignup('waiting', 'awaiting_confirmation', { opportunity: { ...mySignup('', 'upcoming').opportunity, title: 'Weed beds', startAt: '2030-11-02T14:00:00Z' } }),
        mySignup('done', 'completed', { opportunity: { ...mySignup('', 'upcoming').opportunity, title: 'Old work' } }),
      ],
      nextBefore: null,
    });
    await render(<VolunteerScreen />);

    const cards = await screen.findAllByRole('button', { name: /^Your opportunity, / });
    expect(cards.map((card) => card.props.accessibilityLabel.split(', ')[1])).toEqual(['Weed beds', 'Harvest squash', 'Plant garlic']);
    expect(screen.getByText('Awaiting confirmation')).toBeOnTheScreen();
    expect(screen.queryByText('Old work')).toBeNull();
  });

  it('opens an opportunity and a signup by its ID', async () => {
    await render(<VolunteerScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: /^Fence repair/ }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/opportunity', params: { id: OPP_B } });
    await fireEvent.press(screen.getByRole('button', { name: /^Your opportunity/ }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/current-opportunity', params: { id: SIGNUP } });
  });

  it('shows more a page at a time', async () => {
    mockFind
      .mockResolvedValueOnce({ opportunities: [found(OPP_B, 'Fence repair')], nextAfter: 'page-2' })
      .mockResolvedValueOnce({ opportunities: [found(OPP_C, 'Plant garlic')], nextAfter: null });
    await render(<VolunteerScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Show more' }));
    expect(mockFind).toHaveBeenLastCalledWith({ farmPublicId: undefined, after: 'page-2' });
    expect(await screen.findByText('Plant garlic')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
  });

  it("narrows to one farm from its page, without the member's signups, and shows every farm again", async () => {
    mockParams = { farm: FARM.publicId, farmName: FARM.name };
    await render(<VolunteerScreen />);
    expect(await screen.findByText('Showing opportunities at Fern Valley Farm.')).toBeOnTheScreen();
    expect(mockFind).toHaveBeenCalledWith({ farmPublicId: FARM.publicId });
    expect(mockListMySignups).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /^Your opportunity/ })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: /^Fence repair/ }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/opportunity', params: { id: OPP_B, farm: FARM.publicId } });
    await fireEvent.press(screen.getByRole('link', { name: 'Show every farm' }));
    expect(mockRouter.setParams).toHaveBeenCalledWith({ farm: undefined, farmName: undefined });
  });

  it('shows the error card, and Retry loads again', async () => {
    mockFind.mockRejectedValueOnce({ code: 'UNAVAILABLE', message: 'Network down.', retryable: true });
    await render(<VolunteerScreen />);
    expect(await screen.findByText('Couldn’t load opportunities')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Fence repair')).toBeOnTheScreen();
    expect(mockFind).toHaveBeenCalledTimes(2);
  });

  it('shows loading, empty, error, and not connected', async () => {
    const onRetry = jest.fn();
    const view = (state: Parameters<typeof VolunteerTabView>[0]['state']) => (
      <VolunteerTabView state={state} onRetry={onRetry} onHome={jest.fn()} onFarms={jest.fn()} />
    );
    const { rerender } = await render(view({ status: 'loading' }));
    expect(screen.getByLabelText('Loading opportunities…')).toBeOnTheScreen();

    await rerender(view({ status: 'ready', sample: false, data: { mine: [], opportunities: [], nextAfter: null, loadingMore: false, loadMoreError: null } }));
    expect(screen.getByText('A little pause in the field')).toBeOnTheScreen();
    expect(screen.queryByText('Open opportunities')).toBeNull();

    await rerender(view({ status: 'error', message: 'x' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalled();

    await rerender(view({ status: 'unavailable' }));
    expect(screen.getByText('Volunteer opportunities will appear here once they’re connected.')).toBeOnTheScreen();
  });

  it('selects Volunteer and opens Home, Farms, and Wallet', async () => {
    await render(<VolunteerScreen />);
    expect(await screen.findByText('Fence repair')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Volunteer' })).toBeSelected();
    await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/home');
    await fireEvent.press(screen.getByRole('tab', { name: 'Farms' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/farms');
    await fireEvent.press(screen.getByRole('tab', { name: 'Wallet' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/wallet');
  });
});

describe('opportunity page', () => {
  it("finds the opportunity a page at a time and shows it in the farm's zone", async () => {
    mockFind
      .mockResolvedValueOnce({ opportunities: [found(OPP_C, 'Plant garlic')], nextAfter: 'page-2' })
      .mockResolvedValueOnce({ opportunities: [found(OPP_B, 'Fence repair')], nextAfter: null });
    mockParams = { id: OPP_B };
    await render(<OpportunityScreen />);

    expect(await screen.findByRole('header', { name: 'Fence repair' })).toBeOnTheScreen();
    expect(mockFind).toHaveBeenLastCalledWith({ farmPublicId: undefined, after: 'page-2' });
    expect(screen.getByText('Fern Valley Farm · Asheville, NC')).toBeOnTheScreen();
    expect(screen.getByLabelText('Sat, Dec 7, 2030')).toBeOnTheScreen();
    expect(screen.getByLabelText('9 am to 12 pm')).toBeOnTheScreen();
    expect(screen.queryByText('Does not repeat')).toBeNull();
    expect(screen.getByText('2 of 4 spots filled')).toBeOnTheScreen();
    expect(screen.getByText('Fence repair, together.')).toBeOnTheScreen();
    expect(screen.getByText('• Bring gloves.')).toBeOnTheScreen();
    expect(screen.getByText('• Check in at the barn.')).toBeOnTheScreen();
    expect(screen.getByText('Closed-toe shoes.')).toBeOnTheScreen();
    expect(screen.getByText('Outdoor terrain')).toBeOnTheScreen();
    expect(screen.queryByText(/Sample data/)).toBeNull();
  });

  it('looks only at the farm it was opened from', async () => {
    mockParams = { id: OPP_B, farm: FARM.publicId };
    await render(<OpportunityScreen />);
    expect(await screen.findByRole('header', { name: 'Fence repair' })).toBeOnTheScreen();
    expect(mockFind).toHaveBeenCalledWith({ farmPublicId: FARM.publicId, after: undefined });
  });

  it('signs up through the sheet, accepting the terms shown, and returns to the tab', async () => {
    mockJoin.mockResolvedValue({});
    mockParams = { id: OPP_B };
    await render(<OpportunityScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Sign up' }));
    expect(screen.getByText('Save your spot and lend a hand.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(mockJoin).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Sign up' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm sign-up' }));
    expect(mockJoin).toHaveBeenCalledWith(OPP_B, 3);
    expect(mockRouter.navigate).toHaveBeenCalledWith('/volunteer');
  });

  it('says so when the farm has changed the terms, and shows the new ones', async () => {
    const changed = 'The farm has changed the terms since you opened this opportunity. Review them, then sign up again.';
    mockJoin.mockRejectedValueOnce({ code: 'CONFLICT', message: changed, retryable: false }).mockResolvedValueOnce({});
    mockParams = { id: OPP_B };
    await render(<OpportunityScreen />);
    mockFind.mockResolvedValue({ opportunities: [found(OPP_B, 'Fence repair', { termsVersion: 4, safetyInfo: 'Hard hats now.' })], nextAfter: null });

    await fireEvent.press(await screen.findByRole('button', { name: 'Sign up' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm sign-up' }));
    expect(await screen.findByText(changed)).toBeOnTheScreen();
    expect(await screen.findByText('Hard hats now.')).toBeOnTheScreen();
    expect(mockRouter.navigate).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Sign up' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm sign-up' }));
    expect(mockJoin).toHaveBeenLastCalledWith(OPP_B, 4);
    expect(mockRouter.navigate).toHaveBeenCalledWith('/volunteer');
  });

  it('shows Signed up for one already joined, and Full for a full one', async () => {
    mockParams = { id: OPP_A };
    await render(<OpportunityScreen />);
    expect(await screen.findByRole('button', { name: 'Signed up, You’re signed up for this opportunity.' })).toBeDisabled();

    mockFind.mockResolvedValue({ opportunities: [found(OPP_B, 'Fence repair', { spotsLeft: 0, full: true })], nextAfter: null });
    mockParams = { id: OPP_B };
    await render(<OpportunityScreen />);
    expect(await screen.findByRole('button', { name: 'Full, no spots left' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Sign up' })).toBeNull();
  });

  it("shows the error card for one that can't be found", async () => {
    mockParams = { id: OPP_C };
    await render(<OpportunityScreen />);
    expect(await screen.findByText('Couldn’t load this opportunity')).toBeOnTheScreen();
  });

  it('goes back, keeps Volunteer selected, and opens Wallet', async () => {
    mockParams = { id: OPP_B };
    await render(<OpportunityScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back to volunteer' }));
    expect(mockRouter.back).toHaveBeenCalled();
    expect(screen.getByRole('tab', { name: 'Volunteer' })).toBeSelected();
    await fireEvent.press(screen.getByRole('tab', { name: 'Wallet' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/wallet');
  });
});

describe("a member's signup page", () => {
  it('shows the terms the member accepted, and withdraws through the sheet', async () => {
    mockWithdraw.mockResolvedValue({});
    mockParams = { id: SIGNUP };
    await render(<CurrentOpportunityScreen />);

    expect(await screen.findByRole('header', { name: 'Harvest squash' })).toBeOnTheScreen();
    expect(mockTerms).toHaveBeenCalledWith(OPP_A, 2);
    expect(screen.getByLabelText('Status: Signed up')).toBeOnTheScreen();
    expect(screen.getByText('• Cut squash.')).toBeOnTheScreen();
    expect(screen.getByText('Wear gloves.')).toBeOnTheScreen();
    expect(screen.getByText('Wheelchair accessible')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Cancel sign-up' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Keep my spot' }));
    expect(mockWithdraw).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Cancel sign-up' }));
    await fireEvent.press(within(screen.getByTestId('volunteer-sheet')).getByRole('button', { name: 'Cancel sign-up' }));
    expect(mockWithdraw).toHaveBeenCalledWith(SIGNUP);
    expect(mockRouter.navigate).toHaveBeenCalledWith('/volunteer');
  });

  it("stays and says why when the server refuses, such as after it's started", async () => {
    const refused = "You can't withdraw once the opportunity has started, or the farm has marked your signup or cancelled the opportunity.";
    mockWithdraw.mockRejectedValue({ code: 'INVALID_STATE_TRANSITION', message: refused, retryable: false });
    mockParams = { id: SIGNUP };
    await render(<CurrentOpportunityScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Cancel sign-up' }));
    await fireEvent.press(within(screen.getByTestId('volunteer-sheet')).getByRole('button', { name: 'Cancel sign-up' }));
    expect(await screen.findByText(refused)).toBeOnTheScreen();
    expect(mockRouter.navigate).not.toHaveBeenCalled();
  });

  it("shows a decided signup's outcome, with no Cancel", async () => {
    for (const [standing, extra, text, chip] of [
      ['completed', { tokensEarned: 5 }, 'You earned 5 tokens from Fern Valley Farm.', 'Completed'],
      ['not_completed', { reasonIncomplete: 'Left early.' }, 'The farm marked this not completed: Left early.', 'Not completed'],
      ['awaiting_confirmation', {}, 'The farm will confirm whether you completed it.', 'Awaiting confirmation'],
    ] as const) {
      mockListMySignups.mockResolvedValue({ signups: [mySignup(SIGNUP, standing, extra)], nextBefore: null });
      mockParams = { id: SIGNUP };
      await render(<CurrentOpportunityScreen />);
      expect(await screen.findByText(text)).toBeOnTheScreen();
      expect(screen.getByLabelText(`Status: ${chip}`)).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Cancel sign-up' })).toBeNull();
    }

    const cancelled = mySignup(SIGNUP, 'cancelled_by_farm', { opportunity: { ...mySignup('', 'upcoming').opportunity, cancelledAt: '2030-12-01T12:00:00Z', cancelledReason: 'Storm coming.' } });
    mockListMySignups.mockResolvedValue({ signups: [cancelled], nextBefore: null });
    await render(<CurrentOpportunityScreen />);
    expect(await screen.findByText('The farm cancelled this opportunity: Storm coming.')).toBeOnTheScreen();
  });

  it('shows where to go and who to contact while the signup is open, and opens each link', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    mockParams = { id: SIGNUP };
    await render(<CurrentOpportunityScreen />);

    expect(await screen.findByRole('header', { name: 'Where to go' })).toBeOnTheScreen();
    expect(mockVisit).toHaveBeenCalledWith(FARM.publicId);
    expect(screen.getByLabelText('Address: 9 Valley Road, Asheville, North Carolina 28801')).toBeOnTheScreen();
    expect(screen.getByText('Contact: Fern Grower')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('link', { name: 'Get directions' }));
    expect(openURL).toHaveBeenLastCalledWith(expect.stringContaining('9%20Valley%20Road%2C%20Asheville%2C%20North%20Carolina%2028801'));
    await fireEvent.press(screen.getByRole('link', { name: 'Call (828) 555-0142' }));
    expect(openURL).toHaveBeenLastCalledWith('tel:8285550142');
    await fireEvent.press(screen.getByRole('link', { name: 'Email fern@valley.test' }));
    expect(openURL).toHaveBeenLastCalledWith('mailto:fern@valley.test');
    openURL.mockRestore();
  });

  it('asks for them only while the signup is open, and shows nothing when the server gives none', async () => {
    mockListMySignups.mockResolvedValue({ signups: [mySignup(SIGNUP, 'awaiting_confirmation')], nextBefore: null });
    mockParams = { id: SIGNUP };
    await render(<CurrentOpportunityScreen />);
    expect(await screen.findByRole('header', { name: 'Where to go' })).toBeOnTheScreen();

    mockVisit.mockResolvedValue(null);
    mockListMySignups.mockResolvedValue({ signups: [mySignup(SIGNUP, 'upcoming')], nextBefore: null });
    await render(<CurrentOpportunityScreen />);
    expect(await screen.findByLabelText('Status: Signed up')).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Where to go' })).toBeNull();

    for (const standing of ['completed', 'not_completed', 'cancelled_by_farm']) {
      mockVisit.mockClear();
      mockListMySignups.mockResolvedValue({ signups: [mySignup(SIGNUP, standing)], nextBefore: null });
      await render(<CurrentOpportunityScreen />);
      expect(await screen.findByLabelText(/^Status: /)).toBeOnTheScreen();
      expect(screen.queryByRole('header', { name: 'Where to go' })).toBeNull();
      expect(mockVisit).not.toHaveBeenCalled();
    }
  });

  it("says so when the device can't open a link", async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No app for this link'));
    mockParams = { id: SIGNUP };
    await render(<CurrentOpportunityScreen />);
    await fireEvent.press(await screen.findByRole('link', { name: 'Get directions' }));
    expect(await screen.findByText('That couldn’t be opened on this device. The details are above.')).toBeOnTheScreen();
    openURL.mockRestore();
  });

  it('finds the signup a page at a time, and shows the error card for an unknown one', async () => {
    mockListMySignups
      .mockResolvedValueOnce({ signups: [mySignup('other', 'completed')], nextBefore: 'page-2' })
      .mockResolvedValueOnce({ signups: [mySignup(SIGNUP, 'upcoming')], nextBefore: null });
    const { result } = await renderHook(() => useCurrentOpportunity(SIGNUP));
    await act(async () => {});
    expect(result.current.state).toMatchObject({ status: 'ready', data: { signupId: SIGNUP } });
    expect(mockListMySignups).toHaveBeenLastCalledWith({ before: 'page-2' });

    mockListMySignups.mockResolvedValue({ signups: [], nextBefore: null });
    mockParams = { id: 'nope' };
    await render(<CurrentOpportunityScreen />);
    expect(await screen.findByText('Couldn’t load your opportunity')).toBeOnTheScreen();
  });

  it('shows loading and the error card with Retry', async () => {
    const onRetry = jest.fn();
    const props = { name: 'Jordan Lee', onBack: jest.fn(), onRetry, onHome: jest.fn(), onFarms: jest.fn() };
    const { rerender } = await render(<CurrentOpportunityView {...props} state={{ status: 'loading' }} />);
    expect(screen.getByLabelText('Loading your opportunity…')).toBeOnTheScreen();
    await rerender(<CurrentOpportunityView {...props} state={{ status: 'error', message: 'x' }} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalled();
  });
});

describe('sample previews', () => {
  const WINTER_GREENS = 'sample-opportunity-winter-greens';
  const MULCH = 'sample-opportunity-mulch-orchard';
  const POLLINATOR_BEDS = 'sample-opportunity-pollinator-beds';

  it('shows the labeled samples on the tab, and calls no service', async () => {
    mockParams = { preview: 'sample' };
    await render(<VolunteerScreen />);
    expect(screen.getByText('Sample data · not connected to Wundergrow records yet')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Your opportunity, Mulch the orchard, Clover Creek Farm, Asheville, North Carolina, Saturday, November 28, 9 am to 11 am, Signed up',
      }),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Restore pollinator beds, .*, Full$/ })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: /^Your opportunity/ }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/current-opportunity', params: { id: MULCH } });
    expect(mockFind).not.toHaveBeenCalled();
    expect(mockListMySignups).not.toHaveBeenCalled();
  });

  it('signs up for a second sample alongside the first, with no blocking', async () => {
    mockParams = { id: WINTER_GREENS };
    await render(<OpportunityScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sign up' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm sign-up' }));
    expect(getSampleVolunteering().signedUp).toEqual([MULCH, WINTER_GREENS]);
    expect(getSampleVolunteering().opportunities.find((item) => item.id === WINTER_GREENS)?.spotsFilled).toBe(4);
    expect(mockRouter.navigate).toHaveBeenCalledWith({ pathname: '/volunteer', params: { preview: 'sample' } });
    expect(mockJoin).not.toHaveBeenCalled();

    mockParams = { preview: 'sample' };
    await render(<VolunteerScreen />);
    expect(screen.getAllByRole('button', { name: /^Your opportunity/ })).toHaveLength(2);
  });

  it('shows Full for a full sample', async () => {
    mockParams = { id: POLLINATOR_BEDS };
    await render(<OpportunityScreen />);
    expect(screen.getByRole('button', { name: 'Full, no spots left' })).toBeDisabled();
  });

  it('follows the date on a sample signup, and cancels it', async () => {
    for (const [today, status] of [
      ['2026-11-27', 'signed_up'],
      ['2026-11-28', 'today'],
      ['2026-11-29', 'completed'],
    ] as const) {
      const { result } = await renderHook(() => useCurrentOpportunity(MULCH, today));
      expect(result.current.state).toMatchObject({ status: 'ready', data: { status } });
      expect(!!result.current.cancel).toBe(status !== 'completed');
    }

    mockParams = { id: MULCH };
    await render(<CurrentOpportunityScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel sign-up' }));
    await fireEvent.press(within(screen.getByTestId('volunteer-sheet')).getByRole('button', { name: 'Cancel sign-up' }));
    expect(getSampleVolunteering().signedUp).toEqual([]);
    expect(mockRouter.navigate).toHaveBeenCalledWith({ pathname: '/volunteer', params: { preview: 'sample' } });
    expect(mockWithdraw).not.toHaveBeenCalled();
  });

  it('shows "not connected" for samples in production builds', async () => {
    mockShowSample = false;
    mockParams = { preview: 'sample' };
    await render(<VolunteerScreen />);
    expect(screen.getByText('Volunteer opportunities will appear here once they’re connected.')).toBeOnTheScreen();
    const { result } = await renderHook(() => useOpportunity(WINTER_GREENS));
    expect(result.current.state.status).toBe('unavailable');
    expect(result.current.signUp).toBeUndefined();
  });
});

describe('public data only', () => {
  it('shows no contact details or street address, and the types hold none', async () => {
    const pattern = /@|phone|street|address|\(\d{3}\)|\b\d{5}\b/i;
    await render(<VolunteerScreen />);
    expect(await screen.findByText('Fence repair')).toBeOnTheScreen();
    expect(screen.queryAllByText(pattern, { includeHiddenElements: true })).toHaveLength(0);
    mockParams = { id: OPP_B };
    await render(<OpportunityScreen />);
    expect(await screen.findByRole('header', { name: 'Fence repair' })).toBeOnTheScreen();
    expect(screen.queryAllByText(pattern, { includeHiddenElements: true })).toHaveLength(0);
    // Only a signup's own page asks for the farm's address and contact details.
    expect(mockVisit).not.toHaveBeenCalled();

    for (const opportunity of sampleOpportunities()) {
      expect(Object.keys(opportunity.farm).sort()).toEqual(['city', 'name', 'state']);
      expect(Object.keys(opportunity).some((key) => /contact|email|phone|address|street/i.test(key))).toBe(false);
    }
  });
});

describe('rules and text', () => {
  it('formats times and card labels', () => {
    expect(timeRange('09:00', '11:00')).toBe('9–11 am');
    expect(timeRange('09:00', '12:00')).toBe('9 am–12 pm');
    expect(timeRange('13:30', '15:00')).toBe('1:30–3 pm');
    const one = { ...sampleOpportunities()[0], spotsFilled: 4 };
    expect(opportunityCardLabel(one)).toMatch(/, 1 spot left$/);
  });

  it("works out a signup's status from its standing, Today by the farm's calendar", () => {
    expect(signupStatus('upcoming', '2030-12-07', '2030-12-06')).toBe('signed_up');
    expect(signupStatus('upcoming', '2030-12-07', '2030-12-07')).toBe('today');
    expect(signupStatus('not_completed', '2030-12-07', '2030-12-09')).toBe('not_completed');
    expect(currentStatus('2026-11-28', '2026-11-28')).toBe('today');
    // 3 AM UTC on Dec 8 is still Dec 7 in New York.
    expect(farmToday('America/New_York', new Date('2030-12-08T03:00:00Z'))).toBe('2030-12-07');
    expect(farmToday(null, new Date('2030-12-08T03:00:00Z'))).toBe('2030-12-08');
    expect(requirementLines(' One.\n\n Two. ')).toEqual(['One.', 'Two.']);
    expect(requirementLines(null)).toEqual([]);
  });
});

describe('Volunteer in the other bottom bars', () => {
  it('opens the Volunteer tab from the community home, its link, and farm discovery', async () => {
    const onOpenVolunteer = jest.fn();
    await render(
      <CommunityHomeView
        name="Jordan Lee"
        state={{ status: 'ready', sample: false, data: { tokenBalance: 0, signups: [] } }}
        onOpenFarms={jest.fn()}
        onOpenVolunteer={onOpenVolunteer}
      />,
    );
    await fireEvent.press(screen.getByRole('tab', { name: 'Volunteer' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Find opportunities' }));
    expect(onOpenVolunteer).toHaveBeenCalledTimes(2);

    const onVolunteer = jest.fn();
    await render(<FarmDiscoveryView state={{ status: 'unavailable' }} onRefetch={jest.fn()} onHome={jest.fn()} onVolunteer={onVolunteer} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Volunteer' }));
    expect(onVolunteer).toHaveBeenCalled();
  });
});
