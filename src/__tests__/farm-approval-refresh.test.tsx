import type { Session, Subscription, User } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus, Pressable, Text } from 'react-native';

import { AuthProvider, type AuthServices, useAuth } from '@/hooks/use-auth';
import { useFarmApprovalRefresh } from '@/hooks/use-farm-approval-refresh';
import type { Farm } from '@/services/farm-service';

// Admin and volunteering plan entry 1.3: a farm waiting for approval sees it
// without signing out. Runs inside the real AuthProvider, so the approval
// reaches the farm the screens read.

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual('react').useEffect(effect, [effect]),
}));

const user = { id: 'user-id' } as User;
const session = { access_token: 'access-token', user } as Session;
const waitingFarm = {
  id: 'farm-id',
  profile_id: user.id,
  farm_name: 'Juniper Ridge Farm',
  contact_person: 'Parker Pending',
  approval_status: false,
  approved_at: null,
} as Farm;
const approvedFarm = { ...waitingFarm, approval_status: true, approved_at: '2026-11-16T18:00:00.12345+00:00' } as Farm;

let appStateHandler: ((state: AppStateStatus) => void) | null = null;
const removeListener = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  appStateHandler = null;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
    appStateHandler = handler as (state: AppStateStatus) => void;
    return { remove: removeListener } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
});

function services(signedInFarm: Farm): AuthServices {
  return {
    getSession: jest.fn().mockResolvedValue(session),
    onAuthChange: jest.fn(() => ({ id: 'sub', callback: jest.fn(), unsubscribe: jest.fn() }) as unknown as Subscription),
    adminExists: jest.fn().mockResolvedValue(true),
    getCurrentProfile: jest.fn().mockResolvedValue({ id: user.id, name: 'Parker Pending', role: 'farm' }),
    getMyFarm: jest.fn().mockResolvedValue(signedInFarm),
    invitationPending: jest.fn().mockResolvedValue(false),
    signOut: jest.fn().mockResolvedValue(undefined),
    deleteAccount: jest.fn().mockResolvedValue(undefined),
  };
}

function Dashboard({ refresh }: { refresh: () => Promise<Farm | null> }) {
  useFarmApprovalRefresh(refresh);
  const { status, farm, setFarm } = useAuth();
  return (
    <>
      <Text testID="status">{status}</Text>
      <Text testID="approved">{String(farm?.approval_status ?? 'none')}</Text>
      <Text testID="approved-at">{farm?.approved_at ?? 'none'}</Text>
      <Text testID="farm-name">{farm?.farm_name ?? 'none'}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Rename farm"
        onPress={() => farm && setFarm({ ...farm, farm_name: 'Renamed Farm' })}>
        <Text>Rename farm</Text>
      </Pressable>
    </>
  );
}

async function renderDashboard(refresh: jest.Mock, signedInFarm: Farm = waitingFarm) {
  await render(
    <AuthProvider services={services(signedInFarm)}>
      <Dashboard refresh={refresh} />
    </AuthProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedIn'));
}

describe('useFarmApprovalRefresh', () => {
  it('picks up the approval when the dashboard comes into view', async () => {
    const refresh = jest.fn().mockResolvedValue(approvedFarm);
    await renderDashboard(refresh);

    await waitFor(() => expect(screen.getByTestId('approved')).toHaveTextContent('true'));
    expect(screen.getByTestId('approved-at')).toHaveTextContent(approvedFarm.approved_at!);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('stays waiting while the farm isn\'t approved', async () => {
    const refresh = jest.fn().mockResolvedValue(waitingFarm);
    await renderDashboard(refresh);

    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('approved')).toHaveTextContent('false');
  });

  it('keeps an edit saved while the check was running', async () => {
    let finish: (farm: Farm) => void = () => {};
    const refresh = jest.fn(() => new Promise<Farm>((resolve) => { finish = resolve; }));
    await renderDashboard(refresh);
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));

    await fireEvent.press(screen.getByRole('button', { name: 'Rename farm' }));
    await act(async () => finish({ ...approvedFarm, farm_name: 'Juniper Ridge Farm' }));

    expect(screen.getByTestId('approved')).toHaveTextContent('true');
    expect(screen.getByTestId('farm-name')).toHaveTextContent('Renamed Farm');
  });

  it('checks again when the app returns to the foreground, then stops once approved', async () => {
    const refresh = jest.fn().mockResolvedValueOnce(waitingFarm).mockResolvedValueOnce(approvedFarm);
    await renderDashboard(refresh);
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));

    await act(async () => appStateHandler?.('background'));
    expect(refresh).toHaveBeenCalledTimes(1);

    await act(async () => appStateHandler?.('active'));
    await waitFor(() => expect(screen.getByTestId('approved')).toHaveTextContent('true'));
    expect(refresh).toHaveBeenCalledTimes(2);
    expect(removeListener).toHaveBeenCalled();
  });

  it('changes nothing when a check fails, and tries again on the next return', async () => {
    const refresh = jest.fn().mockRejectedValueOnce(new TypeError('Network request failed')).mockResolvedValueOnce(approvedFarm);
    await renderDashboard(refresh);
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('approved')).toHaveTextContent('false');

    await act(async () => appStateHandler?.('active'));
    await waitFor(() => expect(screen.getByTestId('approved')).toHaveTextContent('true'));
  });

  it('ignores a different farm', async () => {
    const refresh = jest.fn().mockResolvedValue({ ...approvedFarm, id: 'other-farm' });
    await renderDashboard(refresh);

    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('approved')).toHaveTextContent('false');
  });

  it('never reads the farm again for an approved farm', async () => {
    const refresh = jest.fn();
    await renderDashboard(refresh, approvedFarm);

    expect(screen.getByTestId('approved')).toHaveTextContent('true');
    expect(refresh).not.toHaveBeenCalled();
    expect(AppState.addEventListener).not.toHaveBeenCalled();
  });
});
