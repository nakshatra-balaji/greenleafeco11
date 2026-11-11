import { userEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import FarmContactScreen from '@/app/(farm-setup)/contact';
import type { AuthContextValue } from '@/hooks/use-auth';
import { createFarm } from '@/services/farm-service';

jest.mock('@/services/farm-service', () => ({
  createFarm: jest.fn(),
}));

// Once the farm exists, the routing rules open Home; the screen refreshes the
// signed-in state so they do.
const mockAuth = {
  profile: { id: 'farm-id', name: 'Maria Rodriguez', role: 'farm' as const },
  session: { user: { email: 'maria@sunvalleyfarm.com' } },
  reload: jest.fn(),
  signOut: jest.fn(),
} as unknown as Pick<AuthContextValue, 'profile' | 'session' | 'reload' | 'signOut'>;

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => mockAuth,
}));

const mockCreateFarm = jest.mocked(createFarm);

async function renderContact() {
  // With RNTL 14, render is async: await the router before querying `screen`.
  await renderRouter({ contact: FarmContactScreen }, { initialUrl: '/contact' });
}

beforeEach(() => {
  mockCreateFarm.mockReset();
  jest.mocked(mockAuth.reload).mockReset();
  jest.mocked(mockAuth.signOut).mockReset();
});

describe('FarmContactScreen', () => {
  it('shows step 1 with the contact person and email filled in from the account', async () => {
    await renderContact();

    expect(await screen.findByRole('header', { name: 'Farm Contact' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Step 1 of 3: Contact')).toBeOnTheScreen();
    expect(screen.getByLabelText('Farm Name')).toHaveProp('value', '');
    expect(screen.getByLabelText('Contact Person')).toHaveProp('value', 'Maria Rodriguez');
    expect(screen.getByLabelText('Email Address')).toHaveProp('value', 'maria@sunvalleyfarm.com');
    expect(screen.getByRole('button', { name: 'Next Step →' })).toBeDisabled();
  });

  it('requires the shared account/contact name but permits an empty contact email', async () => {
    await renderContact();
    const user = userEvent.setup();

    await user.clear(await screen.findByLabelText('Contact Person'));
    await user.clear(screen.getByLabelText('Email Address'));
    await user.type(screen.getByLabelText('Farm Name'), 'Sun Valley');

    expect(screen.getByRole('button', { name: 'Next Step →' })).toBeDisabled();
    await user.type(screen.getByLabelText('Contact Person'), 'Maya Balaji');
    expect(screen.getByRole('button', { name: 'Next Step →' })).toBeEnabled();
    expect(screen.queryByText(/All fields complete/)).not.toBeOnTheScreen();
  });

  it('shows the complete banner once every field is filled in', async () => {
    await renderContact();
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Farm Name'), 'Sun Valley');
    await user.type(screen.getByLabelText('Phone Number'), '+1 (555) 019-2834');

    expect(screen.getByText('✓ All fields complete — ready to continue!')).toBeOnTheScreen();
  });

  it('rejects an invalid phone number or email once the field is left', async () => {
    await renderContact();
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Farm Name'), 'Sun Valley');
    await user.type(screen.getByLabelText('Phone Number'), 'call me');
    await user.clear(screen.getByLabelText('Email Address'));
    await user.type(screen.getByLabelText('Email Address'), 'maria@');
    await user.type(screen.getByLabelText('Farm Name'), '!');

    expect(screen.getByText('Please enter a valid phone number')).toBeOnTheScreen();
    expect(screen.getByText('Please enter a valid email address')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Next Step →' })).toBeDisabled();
  });

  it('creates the farm with trimmed details, leaving blank fields empty, then refreshes', async () => {
    mockCreateFarm.mockResolvedValue({ id: 'farm' } as never);
    await renderContact();
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Farm Name'), '  Sun Valley  ');
    await user.press(screen.getByRole('button', { name: 'Next Step →' }));

    expect(mockCreateFarm).toHaveBeenCalledWith({
      farmName: 'Sun Valley',
      contactPerson: 'Maria Rodriguez',
      contactPhone: null,
      contactEmail: 'maria@sunvalleyfarm.com',
    });
    await waitFor(() => expect(mockAuth.reload).toHaveBeenCalledTimes(1));
  });

  it('shows the service error and stays when creating the farm fails', async () => {
    mockCreateFarm.mockRejectedValue({
      code: 'UNAVAILABLE',
      message: 'Unable to connect. Check your connection and try again.',
      retryable: true,
    });
    await renderContact();
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Farm Name'), 'Sun Valley');
    await user.press(screen.getByRole('button', { name: 'Next Step →' }));

    expect(
      await screen.findByText('Unable to connect. Check your connection and try again.'),
    ).toBeOnTheScreen();
    expect(mockAuth.reload).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Next Step →' })).toBeEnabled();
  });

  it('signs out from the provisional link', async () => {
    await renderContact();

    await userEvent.setup().press(await screen.findByRole('link', { name: 'Sign out' }));

    expect(mockAuth.signOut).toHaveBeenCalledTimes(1);
  });
});


it('shows a recoverable error when setup sign-out fails', async () => {
  jest.mocked(mockAuth.signOut).mockRejectedValueOnce(new Error('offline'));
  await renderContact();
  await userEvent.setup().press(await screen.findByRole('link', { name: 'Sign out' }));
  expect(await screen.findByText('Unable to sign out. Please try again.')).toBeOnTheScreen();
  expect(screen.getByRole('link', { name: 'Sign out' })).toBeEnabled();
});
