import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react-native';

import CurrentOpportunityScreen from '@/app/(app)/(community)/current-opportunity';
import OpportunityScreen from '@/app/(app)/(community)/opportunity';
import VolunteerScreen from '@/app/(app)/(community)/volunteer';
import { CommunityHomeView } from '@/components/community-home-view';
import { FarmDiscoveryView } from '@/components/farm-discovery-view';
import { CurrentOpportunityView } from '@/components/opportunity-detail-view';
import { VolunteerTabView } from '@/components/volunteer-tab-view';
import { getSampleVolunteering, resetSampleVolunteering, sampleOpportunities } from '@/constants/volunteer-samples';
import { useCurrentOpportunity, useOpportunity, useVolunteerTab } from '@/hooks/use-volunteer';
import { currentStatus, opportunityCardLabel, timeRange } from '@/utils/volunteer';

// The community Volunteer screens (GLE-181, Figma community-volunteer*), over
// labeled sample data held in memory. Nothing calls Supabase.

const mockRouter = { navigate: jest.fn(), push: jest.fn(), back: jest.fn(), replace: jest.fn(), setParams: jest.fn(), canGoBack: () => true };
let mockParams: Record<string, string | undefined> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ profile: { name: 'Jordan Lee' } }) }));

// The screens never read the real clock in these tests.
let mockToday = '2026-11-17';
jest.mock('@/utils/volunteer', () => ({ ...jest.requireActual('@/utils/volunteer'), localToday: () => mockToday }));

let mockShowSample = true;
jest.mock('@/constants/role-home', () => ({
  get SHOW_SAMPLE_HOME_DATA() {
    return mockShowSample;
  },
  EVIDENCE_WAITING_DAYS: 5,
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockToday = '2026-11-17';
  mockShowSample = true;
  resetSampleVolunteering();
});

const WINTER_GREENS = 'sample-opportunity-winter-greens';
const POLLINATOR_BEDS = 'sample-opportunity-pollinator-beds';
const COMPOST_BEDS = 'sample-opportunity-compost-beds';

describe('Volunteer tab', () => {
  it('shows the current opportunity card above the open opportunities, each with one label', async () => {
    await render(<VolunteerScreen />);

    expect(screen.getByRole('header', { name: 'Volunteer' })).toBeOnTheScreen();
    expect(screen.getByText('Sample data · not connected to Green Leaf records yet')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Your current opportunity, Mulch the orchard, Clover Creek Farm, Asheville, North Carolina, Saturday, November 28, 9 am to 11 am, Signed up',
      }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Open opportunities')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Help plant winter greens, Clover Creek Farm, Asheville, North Carolina, Saturday, November 21, 9 am to 12 pm, 2 spots left',
      }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Sat, Nov 21 · 9 am–12 pm')).toBeOnTheScreen();
    // The current opportunity isn't listed again among the open ones.
    expect(screen.getAllByText('Mulch the orchard')).toHaveLength(1);
  });

  it('leaves out the current card when there is none', async () => {
    resetSampleVolunteering({ currentId: null });
    await render(<VolunteerScreen />);
    expect(screen.queryByText('Your current opportunity')).toBeNull();
    expect(screen.getByRole('button', { name: /^Mulch the orchard, .*3 spots left$/ })).toBeOnTheScreen();
  });

  it('opens an opportunity and the current opportunity', async () => {
    await render(<VolunteerScreen />);
    await fireEvent.press(screen.getByRole('button', { name: /^Help plant winter greens/ }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/opportunity', params: { id: WINTER_GREENS } });
    await fireEvent.press(screen.getByRole('button', { name: /^Your current opportunity/ }));
    expect(mockRouter.push).toHaveBeenCalledWith('/current-opportunity');
  });

  it("won't open a Full opportunity", async () => {
    await render(<VolunteerScreen />);
    const full = screen.getByRole('button', { name: /^Restore pollinator beds, .*, Full$/ });
    expect(full).toBeDisabled();
    expect(screen.getByText('Full')).toBeOnTheScreen();
    await fireEvent.press(full);
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it('shows loading, empty, error (Retry refetches), and not connected', async () => {
    const onRetry = jest.fn();
    const view = (state: Parameters<typeof VolunteerTabView>[0]['state']) => (
      <VolunteerTabView name="Jordan Lee" state={state} onRetry={onRetry} onHome={jest.fn()} onFarms={jest.fn()} />
    );
    const { rerender } = await render(view({ status: 'loading' }));
    expect(screen.getByLabelText('Loading opportunities')).toBeOnTheScreen();

    await rerender(view({ status: 'ready', sample: true, data: { current: null, opportunities: [] } }));
    expect(screen.getByText('A little pause in the field')).toBeOnTheScreen();
    expect(screen.queryByText('Open opportunities')).toBeNull();

    await rerender(view({ status: 'error', message: 'x' }));
    expect(screen.getByText('Couldn’t load opportunities')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalled();

    await rerender(view({ status: 'unavailable' }));
    expect(screen.getByText('Volunteer opportunities will appear here once they’re connected.')).toBeOnTheScreen();
  });

  it('retries from the error preview by reloading', async () => {
    mockParams = { preview: 'error' };
    await render(<VolunteerScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(mockRouter.setParams).toHaveBeenCalledWith({ preview: undefined });

    const { result } = await renderHook(() => useVolunteerTab('2026-11-17'));
    const first = result.current.state;
    await act(() => result.current.refetch());
    expect(result.current.state).not.toBe(first);
    expect(result.current.state).toEqual(first);
  });

  it('selects Volunteer and opens Home, Farms, and Wallet', async () => {
    await render(<VolunteerScreen />);
    expect(screen.getByRole('tab', { name: 'Volunteer' })).toBeSelected();
    await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/home');
    await fireEvent.press(screen.getByRole('tab', { name: 'Farms' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/farms');
    await fireEvent.press(screen.getByRole('tab', { name: 'Wallet' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/wallet');
  });

  it('shows "not connected" and no sample in production builds', async () => {
    mockShowSample = false;
    await render(<VolunteerScreen />);
    expect(screen.getByText('Volunteer opportunities will appear here once they’re connected.')).toBeOnTheScreen();
    expect(screen.queryByText(/Sample data/)).toBeNull();
  });
});

describe('opportunity page', () => {
  it('shows every section from the data', async () => {
    mockParams = { id: WINTER_GREENS };
    await render(<OpportunityScreen />);

    expect(screen.getByText('Opportunity')).toBeOnTheScreen();
    expect(screen.getByText('Sample data · not connected to Green Leaf records yet')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Help plant winter greens' })).toBeOnTheScreen();
    expect(screen.getByText('Clover Creek Farm · Asheville, NC')).toBeOnTheScreen();
    expect(screen.getByLabelText('Sat, Nov 21, 2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('9 am to 12 pm')).toBeOnTheScreen();
    expect(screen.getByText('9 am–12 pm')).toBeOnTheScreen();
    expect(screen.getByLabelText('Weekly')).toBeOnTheScreen();
    expect(screen.getByText('3 of 5 spots filled')).toBeOnTheScreen();
    expect(screen.getByText('Help plant winter greens and keep fresh food growing for local neighbors.')).toBeOnTheScreen();
    expect(screen.getByText('What you’ll do')).toBeOnTheScreen();
    expect(screen.getByText('• Plant seedlings in prepared beds.')).toBeOnTheScreen();
    expect(screen.getByText('• Check out with the farm lead.')).toBeOnTheScreen();
    expect(screen.getByText('Safety')).toBeOnTheScreen();
    expect(screen.getByText('Wear closed-toe shoes and gloves.\nBring water and sun protection.')).toBeOnTheScreen();
    expect(screen.getByText('Accessibility')).toBeOnTheScreen();
    expect(screen.getByText('Wheelchair accessible')).toBeOnTheScreen();
    expect(screen.getByText('Level paths and raised beds.\nAccessible restroom available.')).toBeOnTheScreen();
  });

  it('blocks sign-up while you have a current opportunity, and says why', async () => {
    mockParams = { id: WINTER_GREENS };
    await render(<OpportunityScreen />);
    expect(screen.getByRole('button', { name: 'Sign up, Finish or cancel your current opportunity first.' })).toBeDisabled();
    expect(screen.getByText('Finish or cancel your current opportunity first.', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('shows a disabled Full button for a full opportunity', async () => {
    resetSampleVolunteering({ currentId: null });
    mockParams = { id: POLLINATOR_BEDS };
    await render(<OpportunityScreen />);
    expect(screen.getByRole('button', { name: 'Full, no spots left' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Sign up' })).toBeNull();
  });

  it('confirms a sign-up in a sheet, which makes it current and blocks the others', async () => {
    resetSampleVolunteering({ currentId: null });
    mockParams = { id: WINTER_GREENS };
    await render(<OpportunityScreen />);

    // Cancel in the sheet changes nothing.
    await fireEvent.press(screen.getByRole('button', { name: 'Sign up' }));
    expect(screen.getByText('Save your spot and lend a hand.')).toBeOnTheScreen();
    expect(screen.getByText('Sat, Nov 21 · 9 am–12 pm')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText('Save your spot and lend a hand.')).toBeNull();
    expect(getSampleVolunteering().currentId).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Sign up' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm sign-up' }));
    expect(getSampleVolunteering().currentId).toBe(WINTER_GREENS);
    expect(getSampleVolunteering().opportunities.find((item) => item.id === WINTER_GREENS)?.spotsFilled).toBe(4);
    expect(mockRouter.navigate).toHaveBeenCalledWith('/volunteer');

    const tab = await renderHook(() => useVolunteerTab('2026-11-17'));
    expect(tab.result.current.state).toMatchObject({ status: 'ready', data: { current: { opportunity: { id: WINTER_GREENS }, status: 'signed_up' } } });
    const other = await renderHook(() => useOpportunity(COMPOST_BEDS, '2026-11-17'));
    expect(other.result.current.state).toMatchObject({ status: 'ready', data: { availability: { kind: 'blocked' } } });
    expect(other.result.current.signUp).toBeUndefined();
  });

  it('offers no sign-up in production builds', async () => {
    mockShowSample = false;
    resetSampleVolunteering({ currentId: null });
    const { result } = await renderHook(() => useOpportunity(WINTER_GREENS, '2026-11-17'));
    expect(result.current.state.status).toBe('unavailable');
    expect(result.current.signUp).toBeUndefined();
  });

  it('shows the error card for an unknown opportunity', async () => {
    mockParams = { id: 'nope' };
    await render(<OpportunityScreen />);
    expect(screen.getByText('Couldn’t load this opportunity')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeOnTheScreen();
  });

  it('goes back, keeps Volunteer selected, and opens Wallet', async () => {
    mockParams = { id: WINTER_GREENS };
    await render(<OpportunityScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back to volunteer' }));
    expect(mockRouter.back).toHaveBeenCalled();
    expect(screen.getByRole('tab', { name: 'Volunteer' })).toBeSelected();
    await fireEvent.press(screen.getByRole('tab', { name: 'Volunteer' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/volunteer');
    await fireEvent.press(screen.getByRole('tab', { name: 'Wallet' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/wallet');
  });
});

describe('current opportunity page', () => {
  it('shows its status and details, and cancels through a sheet back to the tab', async () => {
    await render(<CurrentOpportunityScreen />);
    expect(screen.getByText('Your opportunity')).toBeOnTheScreen();
    expect(screen.getByLabelText('Status: Signed up')).toBeOnTheScreen();
    expect(screen.getByText('• Spread mulch around orchard trees.')).toBeOnTheScreen();
    expect(screen.getByText('Firm orchard paths and level work areas.\nAccessible restroom available.')).toBeOnTheScreen();

    // Keep my spot changes nothing.
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel sign-up' }));
    expect(screen.getByText('Your spot will open for someone else.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Keep my spot' }));
    expect(getSampleVolunteering().currentId).not.toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Cancel sign-up' }));
    await fireEvent.press(within(screen.getByTestId('volunteer-sheet')).getByRole('button', { name: 'Cancel sign-up' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/volunteer');
    expect(getSampleVolunteering().currentId).toBeNull();
    expect(getSampleVolunteering().opportunities.find((item) => item.id === 'sample-opportunity-mulch-orchard')?.spotsFilled).toBe(2);

    // Back on the tab there's no current card.
    await render(<VolunteerScreen />);
    expect(screen.queryByText('Your current opportunity')).toBeNull();
  });

  it('follows the date: Signed up, Today, then Completed with no Cancel', async () => {
    for (const [today, status] of [
      ['2026-11-27', 'signed_up'],
      ['2026-11-28', 'today'],
      ['2026-11-29', 'completed'],
    ] as const) {
      const { result } = await renderHook(() => useCurrentOpportunity(today));
      expect(result.current.state).toMatchObject({ status: 'ready', data: { status } });
      expect(!!result.current.cancel).toBe(status !== 'completed');
    }
    expect(currentStatus('2026-11-28', '2026-11-28')).toBe('today');

    mockToday = '2026-11-28';
    await render(<CurrentOpportunityScreen />);
    expect(screen.getByLabelText('Status: Today')).toBeOnTheScreen();

    mockToday = '2026-11-29';
    await render(<CurrentOpportunityScreen />);
    expect(screen.getByLabelText('Status: Completed')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Cancel sign-up' })).toBeNull();
  });

  it("doesn't block other opportunities once the current one is Completed", async () => {
    const { result } = await renderHook(() => useOpportunity(WINTER_GREENS, '2026-11-29'));
    expect(result.current.state).toMatchObject({ status: 'ready', data: { availability: { kind: 'open' } } });
    expect(result.current.signUp).toBeDefined();
  });

  it('shows loading and the error card with Retry', async () => {
    const onRetry = jest.fn();
    const props = { name: 'Jordan Lee', onBack: jest.fn(), onRetry, onHome: jest.fn(), onFarms: jest.fn() };
    const { rerender } = await render(<CurrentOpportunityView {...props} state={{ status: 'loading' }} />);
    expect(screen.getByLabelText('Loading your opportunity')).toBeOnTheScreen();
    await rerender(<CurrentOpportunityView {...props} state={{ status: 'error', message: 'x' }} />);
    expect(screen.getByText('Couldn’t load your opportunity')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalled();
  });
});

describe('public data only', () => {
  it('shows no contact details or street address, and the types hold none', async () => {
    const pattern = /@|phone|street|address|\(\d{3}\)|\b\d{5}\b/i;
    await render(<VolunteerScreen />);
    expect(screen.queryAllByText(pattern, { includeHiddenElements: true })).toHaveLength(0);
    mockParams = { id: WINTER_GREENS };
    await render(<OpportunityScreen />);
    expect(screen.queryAllByText(pattern, { includeHiddenElements: true })).toHaveLength(0);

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
});

describe('Volunteer in the other bottom bars', () => {
  it('opens the Volunteer tab from the community home, its button, and farm discovery', async () => {
    const onFindOpportunities = jest.fn();
    await render(
      <CommunityHomeView
        name="Jordan Lee"
        state={{ status: 'unavailable' }}
        onVerifyBadge={jest.fn()}
        onOpenFarms={jest.fn()}
        onFindOpportunities={onFindOpportunities}
        signOut={{ signingOut: false, error: null, onSignOut: jest.fn() }}
      />,
    );
    await fireEvent.press(screen.getByRole('tab', { name: 'Volunteer' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Find volunteer opportunities' }));
    expect(onFindOpportunities).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('tab', { name: 'Wallet' })).toBeDisabled();

    const onVolunteer = jest.fn();
    await render(<FarmDiscoveryView name="Jordan Lee" state={{ status: 'unavailable' }} onRefetch={jest.fn()} onHome={jest.fn()} onVolunteer={onVolunteer} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Volunteer' }));
    expect(onVolunteer).toHaveBeenCalled();
    expect(screen.getByRole('tab', { name: 'Wallet' })).toBeDisabled();
  });
});
