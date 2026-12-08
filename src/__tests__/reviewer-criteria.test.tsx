import { fireEvent, render, screen } from '@testing-library/react-native';
import { ReviewerCriteriaView, type CriteriaState } from '@/components/reviewer-criteria-view';

const actions = { onRetry: jest.fn(), onSelect: jest.fn(), onBack: jest.fn(), onHome: jest.fn(), onProfile: jest.fn() };
const ready: CriteriaState = { status: 'ready', badgeTypes: [{ id: 'cover', name: 'Cover Cropping', description: null, icon: 'cover', position: 0, durationMonths: 12 }], criteria: [{
  id: 'criterion', name: 'Living roots', description: 'Keep soil covered.', rubric: 'Check seasonal coverage.', version: 1, badgeTypeId: 'cover',
  fields: [{ id: 'image', label: 'Field photos', fieldType: 'image', required: true, position: 0, helpText: 'Show the entire field.' }, { id: 'notes', label: 'Notes', fieldType: 'text', required: false, position: 1, helpText: null }],
}] };
beforeEach(() => jest.clearAllMocks());
it('groups criteria and opens a read-only detail', async () => {
  await render(<ReviewerCriteriaView {...actions} state={ready} />);
  expect(screen.getByText('Cover Cropping')).toBeOnTheScreen();
  expect(screen.getByText('1 criterion · 1 badge type')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'View Living roots' }));
  expect(actions.onSelect).toHaveBeenCalledWith('criterion');
  expect(screen.getByRole('tab', { name: 'Criteria' })).toBeSelected();
});
it('shows rubric, ordered field requirements, and back navigation', async () => {
  await render(<ReviewerCriteriaView {...actions} state={ready} selectedId="criterion" />);
  expect(screen.getByText('Check seasonal coverage.')).toBeOnTheScreen();
  expect(screen.getByText('Image · Required')).toBeOnTheScreen();
  expect(screen.getByText('Text · Optional')).toBeOnTheScreen();
  expect(screen.getByText('Show the entire field.')).toBeOnTheScreen();
  expect(screen.queryByRole('textbox')).toBeNull();
  await fireEvent.press(screen.getByRole('link', { name: '‹ All criteria' }));
  expect(actions.onBack).toHaveBeenCalled();
});
it('renders loading and empty states', async () => {
  const view = await render(<ReviewerCriteriaView {...actions} state={{ status: 'loading' }} />);
  expect(screen.getByText('Loading criteria')).toBeOnTheScreen();
  await view.rerender(<ReviewerCriteriaView {...actions} state={{ status: 'ready', criteria: [], badgeTypes: [] }} />);
  expect(screen.getByText('No active criteria yet')).toBeOnTheScreen();
});
it('allows retry and navigation from the error state', async () => {
  await render(<ReviewerCriteriaView {...actions} state={{ status: 'error' }} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(actions.onRetry).toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
  expect(actions.onHome).toHaveBeenCalledWith('Queue');
  expect(screen.queryByRole('tab', { name: 'Profile' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Open reviewer profile' }));
  expect(actions.onProfile).toHaveBeenCalled();
});
it('handles an unavailable criterion and missing optional content', async () => {
  const view = await render(<ReviewerCriteriaView {...actions} state={ready} selectedId="missing" />);
  expect(screen.getByText('Criterion unavailable')).toBeOnTheScreen();
  await view.rerender(<ReviewerCriteriaView {...actions} state={{ ...ready, criteria: [{ ...ready.criteria[0], rubric: null, description: null, fields: [] }] }} selectedId="criterion" />);
  expect(screen.getByText('No approval rubric available.')).toBeOnTheScreen();
  expect(screen.getByText('No description available.')).toBeOnTheScreen();
  expect(screen.getByText('No evidence requirements defined.')).toBeOnTheScreen();
});
