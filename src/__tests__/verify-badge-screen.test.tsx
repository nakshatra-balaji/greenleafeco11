import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import VerifyBadgeScreen from '@/app/verify-badge';

jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ farm: null }) }));

it('validates input without claiming that a badge was verified', async () => {
  await renderRouter({ 'verify-badge': VerifyBadgeScreen }, { initialUrl: '/verify-badge' });
  await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
  expect(screen.getByText('Enter a badge ID.')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Badge ID'), 'some-id');
  await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
  expect(screen.getByText('Badge verification is not connected yet. No badge has been verified.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Scan badge QR code' })).toBeDisabled();
});

it('shows the valid and expired designs only as explicit samples', async () => {
  await renderRouter({ 'verify-badge': VerifyBadgeScreen }, { initialUrl: '/verify-badge' });
  await fireEvent.press(screen.getByRole('button', { name: 'Preview valid badge' }));
  expect(screen.getByText('Valid')).toBeOnTheScreen();
  expect(screen.getByText('Design preview · sample badge, not a verification result')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Verify another badge' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Preview expired badge' }));
  expect(screen.getByText('Expired')).toBeOnTheScreen();
  expect(screen.getByText('Badge inactive')).toBeOnTheScreen();
});


it('previews a missing badge and clears the error when the ID changes', async () => {
  await renderRouter({ 'verify-badge': VerifyBadgeScreen }, { initialUrl: '/verify-badge' });
  await fireEvent.press(screen.getByRole('button', { name: 'Preview badge not found' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Badge not found. Check the ID and try again.');
  await fireEvent.changeText(screen.getByLabelText('Badge ID'), 'another-id');
  expect(screen.queryByRole('alert')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Badge verification is not connected yet. No badge has been verified.');
});
