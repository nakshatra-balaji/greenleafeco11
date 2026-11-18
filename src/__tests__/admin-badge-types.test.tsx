import { fireEvent, render, screen } from '@testing-library/react-native';

import { AdminBadgeTypeEditor } from '@/components/admin-badge-type-editor';
import { AdminCriteriaView } from '@/components/admin-criteria-view';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const badgeType = {
  id: 'type-1', name: 'Soil Health', description: 'Build healthy soil.', icon: 'soil' as const,
  position: 1, durationMonths: 12, active: true,
};

beforeEach(() => jest.clearAllMocks());

it('lists active and inactive badge types and exposes their actions', async () => {
  const onEdit = jest.fn();
  const onToggle = jest.fn();
  const onAdd = jest.fn();
  await render(<AdminCriteriaView
    state={{ status: 'ready', badgeTypes: [badgeType, { ...badgeType, id: 'type-2', name: 'Water Care', icon: 'water', active: false }] }}
    busyId={null} onRetry={jest.fn()} onAdd={onAdd} onEdit={onEdit} onToggle={onToggle} onHome={jest.fn()}
  />);

  expect(screen.getByText('12 months · Active')).toBeOnTheScreen();
  expect(screen.getByText('12 months · Inactive')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Add badge type' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Edit Water Care' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Turn off' }));
  expect(onAdd).toHaveBeenCalled();
  expect(onEdit).toHaveBeenCalledWith('type-2');
  expect(onToggle).toHaveBeenCalledWith(badgeType);
  expect(screen.getByRole('tab', { name: 'Criteria' })).toBeSelected();
});

it('renders loading, failure, and empty states', async () => {
  const props = { busyId: null, onRetry: jest.fn(), onAdd: jest.fn(), onEdit: jest.fn(), onToggle: jest.fn(), onHome: jest.fn() };
  const view = await render(<AdminCriteriaView {...props} state={{ status: 'loading' }} />);
  expect(screen.getAllByLabelText('Loading badge type')).toHaveLength(3);
  await view.rerender(<AdminCriteriaView {...props} state={{ status: 'error', message: 'Could not load types.' }} />);
  expect(screen.getByText('Could not load types.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(props.onRetry).toHaveBeenCalled();
  await view.rerender(<AdminCriteriaView {...props} state={{ status: 'ready', badgeTypes: [] }} />);
  expect(screen.getByText('No badge types yet')).toBeOnTheScreen();
});

it('shows the duration warning and requires a second explicit action', async () => {
  const onSave = jest.fn();
  const onConfirmDuration = jest.fn();
  const onCancelDuration = jest.fn();
  const value = { name: 'Soil Health', description: 'Build healthy soil.', icon: 'soil' as const, durationMonths: 6, durationText: '6' };
  const view = await render(<AdminBadgeTypeEditor value={value} existing saving={false} error={null} fieldErrors={{}}
    confirmDuration={false} onChange={jest.fn()} onSave={onSave} onConfirmDuration={onConfirmDuration}
    onCancelDuration={onCancelDuration} onBack={jest.fn()} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Save badge type' }));
  expect(onSave).toHaveBeenCalled();

  await view.rerender(<AdminBadgeTypeEditor value={value} existing saving={false} error={null} fieldErrors={{}}
    confirmDuration onChange={jest.fn()} onSave={onSave} onConfirmDuration={onConfirmDuration}
    onCancelDuration={onCancelDuration} onBack={jest.fn()} />);
  expect(screen.getByText(/may immediately change farms’ progress/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Save duration change' }));
  expect(onConfirmDuration).toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Go back' }));
  expect(onCancelDuration).toHaveBeenCalled();
});

it('shows field errors and exposes all six icons', async () => {
  await render(<AdminBadgeTypeEditor
    value={{ name: '', description: '', icon: 'soil', durationMonths: 0, durationText: '0' }} existing={false} saving={false}
    error="Please check the highlighted fields." fieldErrors={{ name: 'Add a name.', durationMonths: 'Enter at least 1.', icon: 'Choose an icon.' }}
    confirmDuration={false} onChange={jest.fn()} onSave={jest.fn()} onConfirmDuration={jest.fn()} onCancelDuration={jest.fn()} onBack={jest.fn()}
  />);
  expect(screen.getByText('Please check the highlighted fields.')).toBeOnTheScreen();
  expect(screen.getByLabelText('Name')).toHaveProp('accessibilityHint', 'Add a name.');
  expect(screen.getAllByRole('radio')).toHaveLength(6);
});
