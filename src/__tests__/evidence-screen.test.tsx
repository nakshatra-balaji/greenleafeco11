import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import SubmitEvidenceScreen from '@/app/(app)/(farm)/submit-evidence';
import { validEvidenceDate } from '@/constants/evidence-preview';

jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ farm: { farm_name: 'Maple Farm' } }) }));
const render = (url = '/submit-evidence') => renderRouter({ 'submit-evidence': SubmitEvidenceScreen, home: () => <Text>Dashboard</Text> }, { initialUrl: url });
it('opens a clearly labeled sample criterion and keeps live actions unavailable', async () => {
  await render();
  expect(await screen.findByText('Choose a criterion')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Preview Cover Cropping form' }));
  expect(screen.getByText('First submission • Not yet reviewed')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Upload soil sample photo' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Submit for review' })).toBeDisabled();
});
it('validates required fields and dates without claiming to submit evidence', async () => {
  await render('/submit-evidence?preview=draft');
  await fireEvent.changeText(await screen.findByLabelText('Farmer practice statement'), 'We planted rye.');
  await fireEvent.changeText(screen.getByLabelText('Cover crop planting date'), '2026-02-30');
  expect(screen.getByText('Enter a valid date as YYYY-MM-DD.')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Cover crop planting date'), '2026-10-15');
  await fireEvent.press(screen.getByRole('button', { name: 'Add sample photo' }));
  expect(screen.getByText('Required evidence complete in this preview.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Submit for review' })).toBeDisabled();
});
it('caps sample files at five and confirms removal', async () => {
  await render('/submit-evidence?preview=draft');
  const add = await screen.findByRole('button', { name: 'Add sample photo' });
  for (let index = 0; index < 5; index++) await fireEvent.press(add);
  expect(add).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Remove sample-1.jpg' }));
  expect(screen.getByText('sample-1.jpg • Sample file')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm remove' }));
  expect(screen.queryByText('sample-1.jpg • Sample file')).toBeNull();
  expect(add).toBeEnabled();
  await fireEvent.press(add);
  expect(screen.getAllByText('sample-1.jpg • Sample file')).toHaveLength(1);
});
it('shows clarification above an editable form with a disabled resubmission action', async () => {
  await render('/submit-evidence?preview=needs_clarification');
  expect(await screen.findByText('Clarification requested')).toBeOnTheScreen();
  expect(screen.getByLabelText('Farmer practice statement')).toHaveProp('editable', true);
  expect(screen.getByRole('button', { name: 'Resubmit for review' })).toBeDisabled();
});
it.each(['submitted', 'approved', 'rejected'])('shows %s evidence read-only', async status => {
  await render(`/submit-evidence?preview=${status}`);
  expect(await screen.findByLabelText('Farmer practice statement')).toHaveProp('editable', false);
  expect(screen.queryByRole('button', { name: 'Add sample photo' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Submit for review' })).toBeNull();
  if (status === 'rejected') {
    await fireEvent.press(screen.getByRole('button', { name: 'Preview a new submission' }));
    expect(screen.getByLabelText('Farmer practice statement')).toHaveDisplayValue('');
    expect(screen.getByText('First submission • Not yet reviewed')).toBeOnTheScreen();
  }
});
it.each([['2026-02-30', false], ['2026-11-07', true], ['2028-02-29', true], ['2026-2-1', false]])('validates calendar date %s', (date, valid) => {
  expect(validEvidenceDate(date as string)).toBe(valid);
});

it('lists every sample criterion before opening its own fields', async () => {
  await render();
  expect(await screen.findByRole('header', { name: 'Select criterion' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Submit for review' })).toBeNull();
  for (const name of ['Cover Cropping', 'Soil Testing', 'Water Care', 'Habitat for Wildlife']) {
    expect(screen.getByRole('button', { name: `Preview ${name} form` })).toBeOnTheScreen();
  }
  await fireEvent.press(screen.getByRole('button', { name: 'Preview Soil Testing form' }));
  expect(screen.getByRole('header', { name: 'Evidence for Soil Testing' })).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('What the results showed'), 'Healthy soil');
  expect(screen.queryByLabelText('Cover crop planting date')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Back to criterion selection' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Preview Water Care form' }));
  expect(screen.getByLabelText('How you conserve water')).toHaveDisplayValue('');
  expect(screen.queryByLabelText('Test date')).toBeNull();
  expect(screen.getByRole('header', { name: 'Evidence for Water Care' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Submit for review' })).toBeDisabled();
});
