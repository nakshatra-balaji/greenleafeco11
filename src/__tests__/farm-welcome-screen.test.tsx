import { userEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import FarmContactScreen from '@/app/(farm-setup)/contact';
import FarmWelcomeScreen from '@/app/(farm-setup)/welcome';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

// Welcome shows only right after sign-up; finishing it keeps the farm on Contact.
const mockFinishWelcome = jest.fn();

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ finishWelcome: mockFinishWelcome, signOut: jest.fn() }),
}));

describe('FarmWelcomeScreen', () => {
  it('welcomes the new farm and continues to the Contact step', async () => {
    // With RNTL 14, render is async: await the router before querying `screen`.
    const router = renderRouter(
      { welcome: FarmWelcomeScreen, contact: FarmContactScreen },
      { initialUrl: '/welcome' },
    );
    await router;
    const user = userEvent.setup();

    expect(
      await screen.findByRole('header', { name: 'Welcome to Wundergrow!' }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Account Created!')).toBeOnTheScreen();
    expect(screen.getByText("What's next?")).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'SET UP MY FARM →' }));

    expect(mockFinishWelcome).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('header', { name: 'Farm Contact' })).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/contact');
  });
});
