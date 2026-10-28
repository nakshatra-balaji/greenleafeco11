import { renderRouter } from 'expo-router/testing-library';

describe('route groups', () => {
  it.each([
    ['/', 'Landing'],
    ['/register', 'Register'],
    ['/login', 'Login'],
    ['/accept-invite', 'Accept Invitation'],
    ['/create-admin', 'Create Admin Account'],
    ['/disclosures', 'Pilot Program Disclosures'],
    ['/welcome', 'Farm Welcome'],
    ['/contact', 'Farm Contact'],
    ['/home', 'Green Leaf'],
    ['/community-welcome', 'Community Welcome'],
    ['/invite', 'Invite User'],
  ])('makes %s available', async (initialUrl, heading) => {
    const router = await renderRouter('./src/app', { initialUrl });

    expect(await router.findByRole('header', { name: heading })).toBeOnTheScreen();
  });
});
