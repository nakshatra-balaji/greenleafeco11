import { Text } from 'react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import HomeScreen from '@/app/home';
import Index from '@/app/index';

// Stub login route so the redirect target renders without the real login screen's dependencies.
const LoginStub = () => <Text>Login stub</Text>;

// With RNTL 14, render is async: renderRouter returns its promise with the router
// helpers (getPathname, ...) attached, so await it before querying `screen`.

describe('Index route', () => {
  it('redirects to the login screen', async () => {
    const router = renderRouter(
      { index: Index, login: LoginStub, home: HomeScreen },
      { initialUrl: '/' },
    );
    await router;

    expect(await screen.findByText('Login stub')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/login');
  });
});

describe('HomeScreen', () => {
  it('shows the Green Leaf placeholder content', async () => {
    await renderRouter({ home: HomeScreen }, { initialUrl: '/home' });

    expect(await screen.findByRole('header', { name: 'Green Leaf' })).toBeOnTheScreen();
    expect(screen.getByText('Regenerative farming pilot program')).toBeOnTheScreen();
    expect(screen.getByText('The app is under construction.')).toBeOnTheScreen();
  });

  it('shows the signed-in user from route params', async () => {
    await renderRouter({ home: HomeScreen }, { initialUrl: '/home?name=Ada&role=farm' });

    expect(await screen.findByText('Signed in as Ada (farm)')).toBeOnTheScreen();
  });
});
