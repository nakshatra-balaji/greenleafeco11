import { renderRouter, screen } from 'expo-router/testing-library';

import AcceptInviteScreen from '@/app/(public)/accept-invite';

describe('AcceptInviteScreen', () => {
  it('shows the invitation layout with every control inert', async () => {
    // With RNTL 14, render is async: await the router before querying `screen`.
    await renderRouter({ 'accept-invite': AcceptInviteScreen }, { initialUrl: '/accept-invite' });

    expect(await screen.findByRole('header', { name: 'Accept Your Invitation' })).toBeOnTheScreen();
    expect(screen.getByText('Authorized Reviewer')).toBeOnTheScreen();
    expect(
      screen.getByText('This invitation link is unique to you and expires in 24 hours.'),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();

    for (const label of ['Full Name', 'Email Address', 'Password', 'Confirm Password']) {
      expect(screen.getByLabelText(label)).toHaveProp('editable', false);
    }
    expect(screen.getByRole('button', { name: 'ACTIVATE ACCOUNT' })).toBeDisabled();
  });
});
