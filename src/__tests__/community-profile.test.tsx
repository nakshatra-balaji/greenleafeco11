import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import CommunityProfileScreen from '@/app/(app)/(community)/community-profile';
import { updateMyName } from '@/services/profile-service';

const mockProfile = { id: 'member', name: 'Ana', role: 'community_member' as const };
const mockSetProfile = jest.fn();
const mockDismissTo = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ dismissTo: mockDismissTo }),
}));

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ profile: mockProfile, setProfile: mockSetProfile }),
}));

jest.mock('@/services/profile-service', () => ({ updateMyName: jest.fn() }));

beforeEach(() => jest.clearAllMocks());

it('prefills the name and returns home with the saved profile', async () => {
  const updated = { ...mockProfile, name: 'Ana Rivera' };
  jest.mocked(updateMyName).mockResolvedValue(updated);
  await render(<CommunityProfileScreen />);
  expect(screen.getByDisplayValue('Ana')).toBeOnTheScreen();

  await fireEvent.changeText(screen.getByLabelText('Name'), 'Ana Rivera');
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

  expect(updateMyName).toHaveBeenCalledWith('Ana Rivera');
  await waitFor(() => expect(mockSetProfile).toHaveBeenCalledWith(updated));
  expect(mockDismissTo).toHaveBeenCalledWith('/home');
});

it('prevents blank saves and lets the member cancel', async () => {
  await render(<CommunityProfileScreen />);
  await fireEvent.changeText(screen.getByLabelText('Name'), '   ');
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

  expect(updateMyName).not.toHaveBeenCalled();
  expect(mockDismissTo).toHaveBeenCalledWith('/home');
});

it('keeps the draft available after a failed save', async () => {
  jest.mocked(updateMyName).mockRejectedValue({
    code: 'NETWORK_ERROR',
    message: 'Could not save your profile.',
    retryable: true,
  });
  await render(<CommunityProfileScreen />);
  await fireEvent.changeText(screen.getByLabelText('Name'), 'Ana Rivera');
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

  expect(await screen.findByText('Could not save your profile.')).toBeOnTheScreen();
  expect(screen.getByDisplayValue('Ana Rivera')).toBeOnTheScreen();
  expect(mockDismissTo).not.toHaveBeenCalled();
});
