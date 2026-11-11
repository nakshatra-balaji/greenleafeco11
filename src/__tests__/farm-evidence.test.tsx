import { fireEvent, render, screen } from '@testing-library/react-native';
import { PracticeIcon } from '@/components/practice-icon';
import { Colors } from '@/constants/theme';
import { FarmEvidence, type EvidenceStatus } from '@/components/farm-evidence';

jest.mock('@/components/practice-icon', () => {
  const actual = jest.requireActual('@/components/practice-icon');
  return { ...actual, PracticeIcon: jest.fn(actual.PracticeIcon) };
});

jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ farm: null }) }));

it('keeps unavailable services distinct from an empty submission list', async () => {
  const { rerender } = await render(<FarmEvidence />);
  expect(screen.getByText('No evidence status to display')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Explore badges' })).toBeDisabled();
  await rerender(<FarmEvidence state={{ status: 'ready', submissions: [] }} />);
  expect(screen.getByText('No evidence submissions yet.')).toBeOnTheScreen();
  expect(screen.queryByText('No evidence status to display')).toBeNull();
});

it('shows all agreed statuses and opens the selected submission by id', async () => {
  const open = jest.fn();
  const explore = jest.fn();
  const statuses: EvidenceStatus[] = ['draft', 'submitted', 'needs_clarification', 'approved', 'rejected'];
  await render(<FarmEvidence state={{ status: 'ready', submissions: statuses.map((status, i) => ({
    id: `submission-${i}`, criterionName: 'Cover Cropping', status,
  })) }} onOpenSubmission={open} onExploreBadges={explore} />);
  for (const label of ['Draft', 'Awaiting review', 'Needs more info', 'Approved', 'Rejected']) {
    expect(screen.getByRole('button', { name: `Cover Cropping — ${label}` })).toBeOnTheScreen();
  }
  await fireEvent.press(screen.getByRole('button', { name: 'Cover Cropping — Needs more info' }));
  expect(open).toHaveBeenCalledWith('submission-2');
  await fireEvent.press(screen.getByRole('button', { name: 'Explore badges' }));
  expect(explore).toHaveBeenCalledTimes(1);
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

it('keeps submissions readable without exposing an action when no open handler exists', async () => {
  await render(<FarmEvidence state={{ status: 'ready', submissions: [
    { id: 's', criterionName: 'Cover Cropping', status: 'needs_clarification' },
  ] }} />);
  expect(screen.getByText('Cover Cropping — Needs more info')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Cover Cropping — Needs more info' })).toBeNull();
});

it('gives the whole row an accessible open action for each status, including long titles', async () => {
  const open = jest.fn();
  const statuses: EvidenceStatus[] = ['draft', 'submitted', 'needs_clarification', 'approved', 'rejected'];
  const names = ['Draft', 'Awaiting review', 'Needs more info', 'Approved', 'Rejected'];
  const criterionName = 'Cover cropping across the north and south fields through the winter';
  await render(<FarmEvidence state={{ status: 'ready', submissions: statuses.map(status => ({ id: status, criterionName, status })) }} onOpenSubmission={open} />);
  for (const [index, status] of statuses.entries()) {
    const row = screen.getByRole('button', { name: `${criterionName} — ${names[index]}` });
    expect(row).toHaveProp('accessibilityHint', 'Open evidence submission');
    await fireEvent.press(row);
    expect(open).toHaveBeenLastCalledWith(status);
  }
  expect(open).toHaveBeenCalledTimes(5);
});

it('distinguishes waiting and clarification with icons, labels, and an amber row', async () => {
  await render(<FarmEvidence state={{ status: 'ready', submissions: [
    { id: 'waiting', criterionName: 'Soil care', status: 'submitted' },
    { id: 'clarification', criterionName: 'Cover crops', status: 'needs_clarification' },
  ] }} onOpenSubmission={jest.fn()} />);
  const warningRow = screen.getByRole('button', { name: 'Cover crops — Needs more info' });
  expect(warningRow).toHaveStyle({ backgroundColor: Colors.light.warningTint });
  expect(screen.getByText('Cover crops — Needs more info')).toHaveStyle({ color: Colors.light.gray1 });
  expect(PracticeIcon).toHaveBeenCalledWith(expect.objectContaining({ name: 'clock' }), undefined);
  expect(PracticeIcon).toHaveBeenCalledWith(expect.objectContaining({ name: 'warning', color: Colors.light.gray1 }), undefined);
});
