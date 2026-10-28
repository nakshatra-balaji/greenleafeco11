import { userEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import FarmContactScreen from '@/app/farm-contact';
import FarmWelcomeScreen from '@/app/farm-welcome';

describe('FarmWelcomeScreen', () => {
  it('welcomes the new farm and continues to the Contact step', async () => {
    // With RNTL 14, render is async: await the router before querying `screen`.
    const router = renderRouter(
      { 'farm-welcome': FarmWelcomeScreen, 'farm-contact': FarmContactScreen },
      { initialUrl: '/farm-welcome' },
    );
    await router;
    const user = userEvent.setup();

    expect(
      await screen.findByRole('header', { name: 'Welcome to Green Leaf!' }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Account Created!')).toBeOnTheScreen();
    expect(screen.getByText("What's next?")).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'SET UP MY FARM →' }));

    expect(await screen.findByRole('header', { name: 'Contact' })).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/farm-contact');
  });
});
