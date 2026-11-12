import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import SubmitEvidenceScreen from '@/app/(app)/(farm)/submit-evidence';
import { badgeCriteriaPreviews, validEvidenceDate } from '@/constants/evidence-preview';

jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ farm: { approval_status: true } }) }));

// The sample previews make no requests; the live screens are tested in evidence-live.test.tsx.
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const render = (url = '/submit-evidence?practice=soil-health') => renderRouter({ 'submit-evidence': SubmitEvidenceScreen, home: () => <Text>Dashboard</Text> }, { initialUrl: url });
const press = async (name: string) => { await fireEvent.press(screen.getByRole('button', { name })); };

it('keeps answers through the two-step review flow and previews a submission without awarding badges', async () => {
  await render('/submit-evidence?practice=soil-health');
  await press('Submit evidence for Cover Cropping');
  await fireEvent.changeText(screen.getByLabelText('Farmer practice statement'), 'We planted rye.');
  await fireEvent.changeText(screen.getByLabelText('Cover crop planting date'), '2026-02-30');
  expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid date as YYYY-MM-DD.');
  await fireEvent.changeText(screen.getByLabelText('Cover crop planting date'), '2026-10-15');
  await press('Add sample photo');
  expect(screen.getByText('STEP 1 OF 2 · ADD EVIDENCE')).toBeOnTheScreen();
  await press('Continue');
  expect(screen.getByText('STEP 2 OF 2 · CHECK & SUBMIT')).toBeOnTheScreen();
  expect(screen.queryByRole('header', { name: 'Add photo' })).toBeNull();
  expect(screen.getByLabelText('Farmer practice statement')).toHaveDisplayValue('We planted rye.');
  expect(screen.getByLabelText('Farmer practice statement')).toHaveProp('editable', false);
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  await press('Edit');
  expect(screen.getByLabelText('Farmer practice statement')).toHaveDisplayValue('We planted rye.');
  await press('Continue');
  await press('Preview sample submission');
  expect(screen.getByText('Submission received')).toBeOnTheScreen();
  expect(screen.getByText('This is a local preview. No evidence has been sent for review.')).toBeOnTheScreen();
  expect(screen.getByRole('tab', { name: 'Badges', selected: true })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'View submission' })).toBeNull();
  await press('Back to badge');
  expect(screen.getByLabelText('Evidence submitted for Cover Cropping')).toBeOnTheScreen();
  await press('View submission for Cover Cropping');
  expect(screen.getByRole('header', { name: 'Submission details' })).toBeOnTheScreen();
  expect(screen.getByLabelText('Farmer practice statement')).toHaveDisplayValue('We planted rye.');
  expect(screen.getByLabelText('Farmer practice statement')).toHaveProp('editable', false);
  expect(screen.getByText('sample-1.jpg • Sample file')).toBeOnTheScreen();
  expect(screen.getByRole('tab', { name: 'Badges', selected: true })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Add sample photo' })).toBeNull();
  await press('Back to dashboard');
  expect(screen.getByRole('button', { name: 'Submit evidence for Soil Testing' })).toBeOnTheScreen();
});

it('requires complete valid evidence and skips the photo step for criteria without images', async () => {
  await render();
  await press('Submit evidence for Soil Testing');
  await press('Continue');
  expect(screen.getByRole('button', { name: 'Preview sample submission' })).toBeDisabled();
  expect(screen.getByText('STEP 2 OF 2 · CHECK & SUBMIT')).toBeOnTheScreen();
  await press('Edit');
  await fireEvent.changeText(screen.getByLabelText('Test date'), '2026-11-07');
  await fireEvent.changeText(screen.getByLabelText('What the results showed'), 'Improved organic matter.');
  await press('Continue');
  expect(screen.getByRole('button', { name: 'Preview sample submission' })).toBeEnabled();
});

it('caps files at five and confirms removal', async () => {
  await render('/submit-evidence?preview=draft');
  for (let index = 0; index < 5; index++) await press('Add sample photo');
  expect(screen.getByRole('button', { name: 'Add sample photo' })).toBeDisabled();
  await press('Remove sample-1.jpg');
  await press('Cancel remove');
  expect(screen.getByText('sample-1.jpg • Sample file')).toBeOnTheScreen();
  await press('Remove sample-1.jpg');
  await press('Confirm remove');
  expect(screen.queryByText('sample-1.jpg • Sample file')).toBeNull();
  expect(screen.getByRole('button', { name: 'Add sample photo' })).toBeEnabled();
});

it.each(['submitted', 'approved', 'rejected'])('shows %s details read-only', async status => {
  await render(`/submit-evidence?preview=${status}`);
  expect(screen.getByLabelText('Farmer practice statement')).toHaveProp('editable', false);
  expect(screen.queryByRole('button', { name: 'Add sample photo' })).toBeNull();
  if (status === 'rejected') {
    await press('Preview a new submission');
    expect(screen.getByLabelText('Farmer practice statement')).toHaveDisplayValue('');
  }
});

it('keeps clarification editable', async () => {
  await render('/submit-evidence?preview=needs_clarification');
  expect(screen.getByText('Clarification requested')).toBeOnTheScreen();
  expect(screen.getByLabelText('Farmer practice statement')).toHaveProp('editable', true);
  await press('Continue');
  expect(screen.getByRole('button', { name: 'Resubmit for review' })).toBeDisabled();
});

it('shows loading without selection actions', async () => {
  await render('/submit-evidence?selectionState=loading');
  expect(screen.getByLabelText('Loading criteria')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Submit evidence for Cover Cropping' })).toBeNull();
});
it('retries the criterion error state', async () => {
  await render('/submit-evidence?selectionState=error');
  await press('Try again');
  expect(screen.getByRole('button', { name: 'Submit evidence for Cover Cropping' })).toBeOnTheScreen();
});
it('shows the empty criterion state', async () => {
  await render('/submit-evidence?selectionState=empty');
  expect(screen.getByText('No criteria available')).toBeOnTheScreen();
});

it.each([['2026-02-30', false], ['2026-11-07', true], ['2028-02-29', true], ['2026-2-1', false]])('validates calendar date %s', (date, valid) => {
  expect(validEvidenceDate(date as string)).toBe(valid);
});

it.each(badgeCriteriaPreviews)('shows multiple independent criterion cards for $name', async badge => {
  await render(`/submit-evidence?practice=${badge.id}`);
  expect(badge.criteria.length).toBeGreaterThan(1);
  for (const criterion of badge.criteria) {
    expect(screen.getByRole('button', { name: `Submit evidence for ${criterion.name}` })).toBeOnTheScreen();
  }
  const selected = badge.criteria[badge.criteria.length - 1];
  await press(`Submit evidence for ${selected.name}`);
  expect(screen.getByRole('header', { name: selected.name })).toBeOnTheScreen();
  for (const field of selected.fields.filter(item => item.type === 'text' || item.type === 'date')) {
    expect(screen.getByLabelText(field.label)).toHaveDisplayValue('');
  }
  await press('Continue');
  expect(screen.getByRole('button', { name: 'Preview sample submission' })).toBeDisabled();
});
