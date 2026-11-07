import { fireEvent, render, screen } from '@testing-library/react-native';
import { FarmEvidence, type EvidenceStatus } from '@/components/farm-evidence';

jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ farm: null }) }));

it('keeps unavailable services distinct from an empty submission list', async () => {
  const { rerender } = await render(<FarmEvidence />);
  expect(screen.getByText('No evidence status to display')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: '＋ Submit evidence' })).toBeDisabled();
  await rerender(<FarmEvidence state={{ status: 'ready', submissions: [] }} />);
  expect(screen.getByText('No evidence submissions yet.')).toBeOnTheScreen();
  expect(screen.queryByText('No evidence status to display')).toBeNull();
});

it('shows all agreed statuses and opens the selected submission by id', async () => {
  const open = jest.fn();
  const submit = jest.fn();
  const statuses: EvidenceStatus[] = ['draft', 'submitted', 'needs_clarification', 'approved', 'rejected'];
  await render(<FarmEvidence state={{ status: 'ready', submissions: statuses.map((status, i) => ({
    id: `submission-${i}`, criterionName: 'Cover Cropping', status,
  })) }} onOpenSubmission={open} onSubmit={submit} />);
  for (const label of ['Draft', 'Awaiting review', 'Needs more info', 'Approved', 'Rejected']) {
    expect(screen.getByRole('button', { name: `Cover Cropping — ${label}` })).toBeOnTheScreen();
  }
  await fireEvent.press(screen.getByRole('button', { name: 'Cover Cropping — Needs more info' }));
  expect(open).toHaveBeenCalledWith('submission-2');
  await fireEvent.press(screen.getByRole('button', { name: '＋ Submit evidence' }));
  expect(submit).toHaveBeenCalledTimes(1);
});

it('shows loading and a recoverable error without claiming the list is empty', async () => {
  const retry = jest.fn();
  const { rerender } = await render(<FarmEvidence state={{ status: 'loading' }} />);
  expect(screen.getByText('Loading…')).toBeOnTheScreen();
  await rerender(<FarmEvidence state={{ status: 'error', message: 'Unable to load evidence. Please try again.' }} onRetry={retry} />);
  expect(screen.getByText('Unable to load evidence. Please try again.')).toBeOnTheScreen();
  expect(screen.queryByText('No evidence submissions yet.')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(retry).toHaveBeenCalledTimes(1);
});
