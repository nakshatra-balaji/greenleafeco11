import { renderRouter, screen } from 'expo-router/testing-library';

import HomeScreen from '@/app/(app)/home';
import type { CurrentProfile } from '@/services/profile-service';

// Home shows the signed-in user's profile from the signed-in state.
const mockAuth: { profile: CurrentProfile | null } = { profile: null };

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => mockAuth,
}));

describe('HomeScreen', () => {
  it('shows the Green Leaf placeholder content', async () => {
    mockAuth.profile = null;
    await renderRouter({ home: HomeScreen }, { initialUrl: '/home' });

    expect(await screen.findByRole('header', { name: 'Green Leaf' })).toBeOnTheScreen();
    expect(screen.getByText('Regenerative farming pilot program')).toBeOnTheScreen();
    expect(screen.getByText('The app is under construction.')).toBeOnTheScreen();
  });

  it('shows the signed-in user', async () => {
    mockAuth.profile = { id: 'farm-id', name: 'Ada', role: 'farm' };
    await renderRouter({ home: HomeScreen }, { initialUrl: '/home' });

    expect(await screen.findByText('Signed in as Ada (farm)')).toBeOnTheScreen();
  });
});
