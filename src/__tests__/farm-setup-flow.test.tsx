import { act, fireEvent, userEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import Contact from '@/app/(farm-setup)/contact';
import Location from '@/app/(farm-setup)/location';
import Profile from '@/app/(farm-setup)/profile';
import type { Farm } from '@/services/farm-service';
import { completeSetup, geocodeMyFarm, setFarmLocation, setShowExactLocation } from '@/services/farm-service';

let mockSavedFarm: Farm | null = null;
const mockAuth = {
  farm: null as Farm | null,
  profile: { id: 'owner', name: 'Maria Rodriguez', role: 'farm' },
  session: { user: { email: 'maria@example.com' } },
  reload: jest.fn(async () => { mockAuth.farm = mockSavedFarm; }),
  setFarm: jest.fn((farm: Farm) => { mockAuth.farm = farm; }),
  signOut: jest.fn(),
};
const NO_POINT = { latitude: null, longitude: null, location_source: null, location_precision: null, show_exact_location: false, located_at: null };
jest.mock('@/hooks/use-auth', () => ({ useAuth: () => mockAuth }));
jest.mock('@/services/farm-service', () => ({
  createFarm: jest.fn(async (input) => {
    mockSavedFarm = { id: 'farm', farm_name: input.farmName, contact_person: input.contactPerson, contact_email: input.contactEmail, contact_phone: input.contactPhone, setup_at: null, ...NO_POINT } as Farm;
    return mockSavedFarm;
  }),
  // The map (farm map plan step 5): a match by default.
  geocodeMyFarm: jest.fn(async () => {
    mockSavedFarm = { ...mockSavedFarm, latitude: 36.6612, longitude: -121.6046, location_source: 'geocoded', location_precision: 'address' } as Farm;
    return { status: 'matched', point: { latitude: 36.6612, longitude: -121.6046 }, precision: 'address', matchedAddress: '1420 MEADOWBROOK RD, SALINAS, CA, 93901' };
  }),
  getMyFarm: jest.fn(async () => mockSavedFarm),
  setFarmLocation: jest.fn(async (latitude: number, longitude: number) => {
    mockSavedFarm = { ...mockSavedFarm, latitude, longitude, location_source: 'farm', location_precision: 'farm' } as Farm;
    return { latitude, longitude, source: 'farm', precision: 'farm', locatedAt: '2026-12-04T12:00:00Z' };
  }),
  setShowExactLocation: jest.fn(async (_id: string, show: boolean) => {
    mockSavedFarm = { ...mockSavedFarm, show_exact_location: show } as Farm;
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
  completeSetup: jest.fn(async () => {
    mockSavedFarm = { ...mockSavedFarm, setup_at: '2026-10-30T20:00:00Z' } as Farm;
    return mockSavedFarm;
  }),
}));

async function renderFlow(initialUrl = '/contact') {
  await renderRouter({ contact: Contact, location: Location, profile: Profile, home: () => <Text>Farm home</Text> }, { initialUrl });
}

beforeEach(() => {
  mockSavedFarm = null;
  mockAuth.farm = null;
  jest.clearAllMocks();
});

it('saves all three steps, supports Back, previews public fields, and completes setup', async () => {
  await renderFlow();
  const user = userEvent.setup();
  for (const name of ['Home', 'Badges', 'Farm settings']) {
    expect(await screen.findByRole('tab', { name })).toBeDisabled();
  }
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
  // The saved address is looked up and shown on the map (farm map plan step 5).
  expect(await screen.findByRole('header', { name: 'Is this your farm?' })).toBeOnTheScreen();
  expect(await screen.findByText(/We found 1420 MEADOWBROOK RD, SALINAS, CA, 93901/)).toBeOnTheScreen();
  expect(geocodeMyFarm).toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Your farm’s pin' })).toBeOnTheScreen();
  await user.press(screen.getByRole('button', { name: 'Next Step →' }));
  // Then Profile: products are added from the dashboard.
  expect(await screen.findByRole('header', { name: 'Public Profile Preview' })).toBeOnTheScreen();
  expect(screen.getByLabelText('Step 3 of 3: Profile')).toBeOnTheScreen();
  expect(screen.getByText('Salinas, California')).toBeOnTheScreen();
  expect(screen.queryByText('1420 Meadowbrook Road')).not.toBeOnTheScreen();
  expect(screen.queryByText('maria@example.com')).not.toBeOnTheScreen();
  await user.press(screen.getByRole('button', { name: 'Back' }));
  expect(await screen.findByLabelText('City')).toHaveProp('value', 'Salinas');
  await user.press(screen.getByRole('button', { name: 'Next Step →' }));
  expect(await screen.findByRole('header', { name: 'Is this your farm?' })).toBeOnTheScreen();
  await user.press(screen.getByRole('button', { name: 'Next Step →' }));
  await user.type(await screen.findByLabelText('Short Bio / Description'), 'Our regenerative farm');
  await user.press(screen.getByRole('button', { name: 'FINISH SETUP →' }));
  expect(await screen.findByText('Farm home')).toBeOnTheScreen();
  expect(completeSetup).toHaveBeenCalledWith('Our regenerative farm');
});

it('asks the farm to place its pin when the address isn\'t found, saves it and the exact-location choice, and goes back to the address', async () => {
  mockSavedFarm = { id: 'farm', farm_name: 'Sun Valley', address_street: null, address_city: null, address_state: null, address_zip: null, setup_at: null, ...NO_POINT } as Farm;
  mockAuth.farm = mockSavedFarm;
  jest.mocked(geocodeMyFarm).mockResolvedValueOnce({ status: 'not_found' });
  await renderFlow('/location');
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Street Address'), '9 Unknown Lane');
  await user.type(screen.getByLabelText('City'), 'Ames');
  await user.press(screen.getByRole('button', { name: 'State / Region' }));
  await user.press(await screen.findByRole('button', { name: 'Iowa' }));
  await user.type(screen.getByLabelText('ZIP / Postal Code'), '50010');
  await user.press(screen.getByRole('button', { name: 'Next Step →' }));

  expect(await screen.findByText(/We couldn’t find that address on the map/)).toBeOnTheScreen();
  // The map opens on the farm's state.
  expect(screen.getByTestId('map-view').props.region).toMatchObject({ latitude: 42.1, longitude: -93.5 });
  await act(() => screen.getByTestId('map-view').props.onPress({ nativeEvent: { coordinate: { latitude: 42.03, longitude: -93.62 } } }));
  expect(setFarmLocation).toHaveBeenCalledWith(42.03, -93.62);
  expect(await screen.findByText('Your pin is saved.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Your farm’s pin' })).toBeOnTheScreen();

  expect(screen.getByRole('switch', { name: 'Show my exact location on the public map' })).toHaveProp('value', false);
  await fireEvent(screen.getByRole('switch', { name: 'Show my exact location on the public map' }), 'valueChange', true);
  expect(setShowExactLocation).toHaveBeenCalledWith('farm', true);

  await user.press(screen.getByRole('button', { name: 'Back' }));
  expect(await screen.findByLabelText('City')).toHaveProp('value', 'Ames');
});

it('lets the farm go on when the map lookup is down, with a way to try again', async () => {
  mockSavedFarm = { id: 'farm', farm_name: 'Sun Valley', address_street: '1 Road', address_city: 'Ames', address_state: 'Iowa', address_zip: '50010', setup_at: null, ...NO_POINT } as Farm;
  mockAuth.farm = mockSavedFarm;
  jest.mocked(geocodeMyFarm).mockRejectedValueOnce({ code: 'UNAVAILABLE', message: 'The map lookup is unavailable right now. Your address is saved; you can place your pin yourself or try again later.', retryable: true });
  await renderFlow('/location');
  const user = userEvent.setup();
  await user.press(await screen.findByRole('button', { name: 'Next Step →' }));
  expect(await screen.findByText(/Your address is saved/)).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Find my address on the map' })).toBeEnabled();
  await user.press(screen.getByRole('button', { name: 'Next Step →' }));
  expect(await screen.findByRole('header', { name: 'Public Profile Preview' })).toBeOnTheScreen();
});

it('resumes an existing farm at Location when its address is missing', async () => {
  mockAuth.farm = { id: 'farm', farm_name: 'Sun Valley', address_street: null, address_city: null, address_state: null, address_zip: null, setup_at: null } as Farm;
  await renderFlow();
  expect(await screen.findByRole('header', { name: 'Farm Location' })).toBeOnTheScreen();
});

it('resumes an existing farm at Profile once its location has been saved', async () => {
  mockAuth.farm = { id: 'farm', farm_name: 'Sun Valley', address_street: 'Private street', address_city: 'Salinas', address_state: 'California', address_zip: '93901', setup_at: null } as Farm;
  await renderFlow();
  expect(await screen.findByRole('header', { name: 'Public Profile Preview' })).toBeOnTheScreen();
});

it('keeps Profile open with an error if completion fails', async () => {
  mockAuth.farm = { id: 'farm', farm_name: 'Sun Valley', address_street: 'Private street', address_city: 'Salinas', address_state: 'California', address_zip: '93901', setup_at: null } as Farm;
  jest.mocked(completeSetup).mockRejectedValueOnce({ code: 'UNAVAILABLE', message: 'Unable to connect.', retryable: true });
  await renderFlow('/profile');
  await userEvent.setup().press(await screen.findByRole('button', { name: 'FINISH SETUP →' }));
  expect(await screen.findByText('Unable to connect.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'FINISH SETUP →' })).toBeEnabled();
  expect(mockAuth.reload).not.toHaveBeenCalled();
});
