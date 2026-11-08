import { fireEvent, render, screen } from '@testing-library/react-native';

import { CriteriaSelection, type SelectableCriterion } from '@/components/criteria-selection';
import { evidenceCriteriaPreviews } from '@/constants/evidence-preview';

const criterion: SelectableCriterion = { ...evidenceCriteriaPreviews[0], active: true };

it('shows requirements and passes the selected criterion to the caller', async () => {
  const onSelect = jest.fn();
  await render(<CriteriaSelection state={{ status: 'ready', criteria: [criterion], submissions: [] }} onSelect={onSelect} />);
  expect(screen.getByLabelText('Soil sample photo (required)')).toBeOnTheScreen();
  expect(screen.getByLabelText('Supporting document (optional)')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Submit evidence for Cover Cropping' }));
  expect(onSelect).toHaveBeenCalledWith(criterion);
});

it.each(['draft', 'needs_clarification'] as const)('excludes a criterion with a %s submission', async status => {
  await render(<CriteriaSelection state={{ status: 'ready', criteria: [criterion], submissions: [{ criterionId: criterion.id, status }] }} onSelect={jest.fn()} />);
  expect(screen.getByText('No criteria available')).toBeOnTheScreen();
  expect(screen.queryByRole('button')).toBeNull();
});

it.each(['rejected'] as const)('allows a new selection after a %s submission', async status => {
  await render(<CriteriaSelection state={{ status: 'ready', criteria: [criterion], submissions: [{ criterionId: criterion.id, status }] }} onSelect={jest.fn()} />);
  expect(screen.getByRole('button', { name: 'Submit evidence for Cover Cropping' })).toBeOnTheScreen();
});

it('hides inactive criteria and leaves other criteria available', async () => {
  const other = { ...evidenceCriteriaPreviews[1], active: true };
  await render(<CriteriaSelection state={{ status: 'ready', criteria: [{ ...criterion, active: false }, other], submissions: [] }} onSelect={jest.fn()} />);
  expect(screen.queryByText(criterion.name)).toBeNull();
  expect(screen.getByRole('button', { name: 'Submit evidence for Soil Testing' })).toBeOnTheScreen();
});

it('shows an empty catalog without offering a selection', async () => {
  await render(<CriteriaSelection state={{ status: 'ready', criteria: [], submissions: [] }} onSelect={jest.fn()} />);
  expect(screen.getByText('No criteria available')).toBeOnTheScreen();
  expect(screen.queryByRole('button')).toBeNull();
});

it('shows loading without offering a selection', async () => {
  await render(<CriteriaSelection state={{ status: 'loading' }} onSelect={jest.fn()} />);
  expect(screen.getByLabelText('Loading criteria')).toBeOnTheScreen();
  expect(screen.queryByRole('button')).toBeNull();
});

it('shows an error and supports retry', async () => {
  const onRetry = jest.fn();
  await render(<CriteriaSelection state={{ status: 'error', message: 'Unable to load criteria.' }} onSelect={jest.fn()} onRetry={onRetry} />);
  expect(screen.getByText('Unable to load criteria.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

it('labels every criterion as required while preserving optional evidence fields', async () => {
  await render(<CriteriaSelection state={{ status: 'ready', criteria: [criterion], submissions: [] }} onSelect={jest.fn()} />);
  expect(screen.getByLabelText('Supporting document (optional)')).toBeOnTheScreen();
  expect(screen.getAllByText('Required').length).toBeGreaterThan(0);
  expect(screen.getByText('Submit evidence')).toBeOnTheScreen();
});

it.each(['submitted', 'approved'] as const)('keeps a %s criterion visible with a checkmark and no add action', async status => {
  await render(<CriteriaSelection state={{ status: 'ready', criteria: [criterion], submissions: [{ criterionId: criterion.id, status }] }} onSelect={jest.fn()} />);
  expect(screen.getByLabelText('Evidence submitted for Cover Cropping')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Submit evidence for Cover Cropping' })).toBeNull();
});
