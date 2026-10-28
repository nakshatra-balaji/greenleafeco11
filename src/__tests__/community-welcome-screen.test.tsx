import { userEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import CommunityWelcomeScreen from '@/app/community-welcome';
import HomeScreen from '@/app/home';

describe('CommunityWelcomeScreen', () => {
  it('welcomes the new member and continues to Home', async () => {
    // With RNTL 14, render is async: await the router before querying `screen`.
    const router = renderRouter(
      { 'community-welcome': CommunityWelcomeScreen, home: HomeScreen },
      { initialUrl: '/community-welcome?name=Alex%20Rivera' },
    );
    await router;
    const user = userEvent.setup();

    expect(
      await screen.findByRole('header', { name: 'Welcome to Green Leaf!' }),
    ).toBeOnTheScreen();
    expect(screen.getByText('As a community member, you can:')).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'EXPLORE GREEN LEAF →' }));

    expect(await screen.findByText('Signed in as Alex Rivera (community_member)')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/home');
  });
});
