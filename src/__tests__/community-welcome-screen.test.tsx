import { Text } from 'react-native';
import { userEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import CommunityWelcomeScreen from '@/app/(app)/community-welcome';

// Welcome shows only right after sign-up; finishing it lets the routing rules open Home.
const mockFinishWelcome = jest.fn();

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ finishWelcome: mockFinishWelcome }),
}));

describe('CommunityWelcomeScreen', () => {
  it('welcomes the new member and continues to Home', async () => {
    // With RNTL 14, render is async: await the router before querying `screen`.
    const router = renderRouter(
      { 'community-welcome': CommunityWelcomeScreen, home: () => <Text>Home stub</Text> },
      { initialUrl: '/community-welcome' },
    );
    await router;
    const user = userEvent.setup();

    expect(
      await screen.findByRole('header', { name: 'Welcome to Wundergrow!' }),
    ).toBeOnTheScreen();
    expect(screen.getByText('As a community member, you can:')).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'EXPLORE WUNDERGROW →' }));

    expect(mockFinishWelcome).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Home stub')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/home');
  });
});
