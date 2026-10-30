import { userEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import Contact from '@/app/(farm-setup)/contact';
import Location from '@/app/(farm-setup)/location';
import Products from '@/app/(farm-setup)/products';
import Profile from '@/app/(farm-setup)/profile';
import type { Farm } from '@/services/farm-service';
import { completeSetup } from '@/services/farm-service';

let mockSavedFarm: Farm | null = null;
const mockAuth = {
  farm: null as Farm | null,
  profile: { id: 'owner', name: 'Maria Rodriguez', role: 'farm' },
  session: { user: { email: 'maria@example.com' } },
  reload: jest.fn(async () => { mockAuth.farm = mockSavedFarm; }),
  signOut: jest.fn(),
};
jest.mock('@/hooks/use-auth', () => ({ useAuth: () => mockAuth }));
jest.mock('@/services/farm-service', () => ({
  createFarm: jest.fn(async (input) => {
    mockSavedFarm = { id: 'farm', farm_name: input.farmName, contact_person: input.contactPerson, contact_email: input.contactEmail, contact_phone: input.contactPhone, setup_at: null } as Farm;
    return mockSavedFarm;
  }),
  updateContact: jest.fn(async (_id, input) => {
    mockSavedFarm = { ...mockSavedFarm, farm_name: input.farmName } as Farm;
    return mockSavedFarm;
  }),
  saveLocation: jest.fn(async (_id, input) => {
    mockSavedFarm = { ...mockSavedFarm, address_street: input.street, address_city: input.city, address_state: input.state, address_zip: input.zip } as Farm;
    return mockSavedFarm;
  }),
  saveProduce: jest.fn(async (_id, items) => {
    mockSavedFarm = { ...mockSavedFarm, produce_selections: items } as Farm;
    return mockSavedFarm;
  }),
  completeSetup: jest.fn(async () => {
    mockSavedFarm = { ...mockSavedFarm, setup_at: '2026-10-30T20:00:00Z' } as Farm;
    return mockSavedFarm;
  }),
}));

async function renderFlow(initialUrl = '/contact') {
  await renderRouter({ contact: Contact, location: Location, products: Products, profile: Profile, home: () => <Text>Farm home</Text> }, { initialUrl });
}

beforeEach(() => {
  mockSavedFarm = null;
  mockAuth.farm = null;
  jest.clearAllMocks();
});

it('saves all four steps, supports Back, previews public fields, and completes setup', async () => {
  await renderFlow();
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Farm Name'), 'Sun Valley');
  await user.press(screen.getByRole('button', { name: 'Next Step →' }));
  expect(await screen.findByRole('header', { name: 'Farm Location' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Next Step →' })).toBeDisabled();
  await user.type(screen.getByLabelText('Street Address'), '1420 Meadowbrook Road');
  await user.type(screen.getByLabelText('City'), 'Salinas');
  await user.press(screen.getByRole('button', { name: 'State / Region' }));
  await user.press(await screen.findByRole('button', { name: 'California' }));
  await user.type(screen.getByLabelText('ZIP / Postal Code'), '93901');
  await user.press(screen.getByRole('button', { name: 'Next Step →' }));
  expect(await screen.findByRole('header', { name: 'What does your farm produce?' })).toBeOnTheScreen();
  await user.press(screen.getByRole('checkbox', { name: 'Vegetables' }));
  await user.type(screen.getByLabelText('Add custom product'), 'Maple Syrup');
  await user.press(screen.getByRole('button', { name: 'Next Step →' }));
  expect(await screen.findByRole('header', { name: 'Public Profile Preview' })).toBeOnTheScreen();
  expect(screen.getByText('Maple Syrup')).toBeOnTheScreen();
  expect(screen.queryByText('1420 Meadowbrook Road')).not.toBeOnTheScreen();
  expect(screen.queryByText('maria@example.com')).not.toBeOnTheScreen();
  await user.press(screen.getByRole('button', { name: 'Back' }));
  expect(await screen.findByRole('checkbox', { name: 'Vegetables' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'Maple Syrup' })).toBeChecked();
  await user.press(screen.getByRole('button', { name: 'Next Step →' }));
  await user.type(await screen.findByLabelText('Short Bio / Description'), 'Our regenerative farm');
  await user.press(screen.getByRole('button', { name: 'FINISH SETUP →' }));
  expect(await screen.findByText('Farm home')).toBeOnTheScreen();
  expect(completeSetup).toHaveBeenCalledWith('Our regenerative farm');
});

it('resumes an existing farm at Products when location has been saved', async () => {
  mockAuth.farm = { id: 'farm', farm_name: 'Sun Valley', address_street: 'Private street', address_city: 'Salinas', address_state: 'California', address_zip: '93901', produce_selections: null, setup_at: null } as Farm;
  await renderFlow();
  expect(await screen.findByRole('header', { name: 'What does your farm produce?' })).toBeOnTheScreen();
});

it('keeps Profile open with an error if completion fails', async () => {
  mockAuth.farm = { id: 'farm', farm_name: 'Sun Valley', address_street: 'Private street', address_city: 'Salinas', address_state: 'California', address_zip: '93901', produce_selections: ['Vegetables'], setup_at: null } as Farm;
  jest.mocked(completeSetup).mockRejectedValueOnce({ code: 'UNAVAILABLE', message: 'Unable to connect.', retryable: true });
  await renderFlow('/profile');
  await userEvent.setup().press(await screen.findByRole('button', { name: 'FINISH SETUP →' }));
  expect(await screen.findByText('Unable to connect.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'FINISH SETUP →' })).toBeEnabled();
  expect(mockAuth.reload).not.toHaveBeenCalled();
});
