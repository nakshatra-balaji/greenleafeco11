import { fireEvent, render, screen, within } from '@testing-library/react-native';

import CriterionScreen from '@/app/(app)/(admin)/criterion';
import CriteriaScreen from '@/app/(app)/(admin)/criteria';
import { listAllBadgeTypes } from '@/services/badge-service';
import { getAdminCriterion, listAllCriteria, saveCriterion, setCriterionActive, type AdminCriterion } from '@/services/criteria-service';

const mockPush = jest.fn();
const mockReplace = jest.fn();
let mockId: string | undefined;

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, dismissTo: jest.fn() }),
  useLocalSearchParams: () => ({ id: mockId }),
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual('react').useEffect(effect, [effect]),
}));

jest.mock('@/services/badge-service', () => ({ listAllBadgeTypes: jest.fn() }));
jest.mock('@/services/criteria-service', () => ({
  getAdminCriterion: jest.fn(),
  listAllCriteria: jest.fn(),
  saveCriterion: jest.fn(),
  setCriterionActive: jest.fn(),
}));

const badge = { id: 'soil', name: 'Soil Health', description: null, active: true, icon: 'soil' as const, durationMonths: 12, position: 1 };
const criterion: AdminCriterion = {
  id: 'cover', name: 'Cover Cropping', description: null, rubric: 'Show cover crops.',
  badgeTypeId: badge.id, version: 1, fields: [], active: false, status: 'draft', hasSubmissions: false,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockId = undefined;
  jest.mocked(listAllBadgeTypes).mockResolvedValue([badge]);
});

it('groups criteria by badge type and retains badge type management', async () => {
  jest.mocked(listAllCriteria).mockResolvedValue([criterion, { ...criterion, id: 'compost', name: 'Composting', status: 'inactive', hasSubmissions: true }]);
  await render(<CriteriaScreen />);
  expect(await screen.findByText('Soil Health · 2')).toBeOnTheScreen();
  expect(screen.getByRole('tab', { name: 'Criteria' })).toBeSelected();
  await fireEvent.press(screen.getByRole('button', { name: 'Cover Cropping, draft' }));
  expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/criterion', params: { id: criterion.id } });
  await fireEvent.press(screen.getByRole('button', { name: 'Manage badge types' }));
  expect(mockPush).toHaveBeenLastCalledWith('/badge-types');
});

it('validates an evidence field and saves the new criterion as a draft', async () => {
  jest.mocked(saveCriterion).mockResolvedValue(criterion);
  await render(<CriterionScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: 'Badge type, Choose a badge type' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Soil Health' }));
  await fireEvent.changeText(screen.getByLabelText('Criterion name'), criterion.name);
  await fireEvent.press(screen.getByRole('button', { name: '+ Add evidence field' }));
  await fireEvent.changeText(screen.getByLabelText('Field name'), 'Pasture photo');
  await fireEvent.press(screen.getByRole('button', { name: 'Add field' }));
  expect(screen.getByText('Choose a field type.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Save as draft' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Field type, Select a field type' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Image upload' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Add field' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Save as draft' }));
  expect(saveCriterion).toHaveBeenCalledWith({
    name: criterion.name, badgeTypeId: badge.id, description: '', rubric: '',
    fields: [{ label: 'Pasture photo', fieldType: 'image', required: true, helpText: '' }],
  }, undefined);
  expect(mockReplace).toHaveBeenCalledWith({ pathname: '/criterion', params: { id: criterion.id } });
  expect(setCriterionActive).not.toHaveBeenCalled();
});

it('confirms activation and keeps a submitted criterion read-only', async () => {
  mockId = criterion.id;
  const locked: AdminCriterion = {
    ...criterion, hasSubmissions: true, status: 'inactive',
    fields: [{ id: 'cover-photo', label: 'Cover crop photo', fieldType: 'image', required: true, position: 1, helpText: null }],
  };
  jest.mocked(getAdminCriterion).mockResolvedValue(locked);
  jest.mocked(setCriterionActive).mockResolvedValue({ ...locked, active: true, status: 'active' });

  await render(<CriterionScreen />);
  expect(await screen.findByText(/criterion content is read-only/i)).toBeOnTheScreen();
  expect(screen.queryByLabelText('Criterion name')).toBeNull();
  expect(screen.queryByRole('button', { name: '+ Add evidence field' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Activate criterion' }));
  expect(screen.getByText(/farms working toward this badge/i)).toBeOnTheScreen();
  expect(setCriterionActive).not.toHaveBeenCalled();
  const dialog = screen.getByLabelText('Criterion activation confirmation');
  await fireEvent.press(within(dialog).getByRole('button', { name: 'Activate criterion' }));
  expect(setCriterionActive).toHaveBeenCalledWith(criterion.id, true);
  expect(await screen.findByRole('button', { name: 'Deactivate' })).toBeOnTheScreen();
});
