import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { FarmSettings } from '@/components/farm-settings';
import { pinMessage } from '@/components/farm-location-picker';
import {
  geocodeMyFarm,
  getMyFarm,
  setFarmLocation,
  setListed,
  saveSettings,
  setShowExactLocation,
  type Farm,
} from '@/services/farm-service';

// Farm settings edits the farm's stored details after setup and saves them together.
const farm: Farm = {
  id: 'farm-1',
  public_id: '00000000-0000-0000-0000-000000000001',
  profile_id: 'profile-1',
  farm_name: 'Maple Farm',
  description: 'Vegetables and herbs.',
  setup_at: '2026-11-01T12:00:00Z',
  listed_status: false,
  approval_status: false,
  approved_at: null,
  contact_phone: null,
  contact_email: 'maple@example.com',
  contact_person: 'Ana',
  address_street: '1 Road',
  address_city: 'Salinas',
  address_state: 'California',
  address_zip: '93901',
  time_zone: 'America/Los_Angeles',
  latitude: null,
  longitude: null,
  location_source: null,
  location_precision: null,
  show_exact_location: false,
  located_at: null,
  created_at: '2026-11-01T12:00:00Z',
  updated_at: '2026-11-01T12:00:00Z',
};

// Like the real signed-in state, setFarm replaces the farm the screen reads.
let mockFarm = farm;
const mockSetFarm = jest.fn();

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ farm: mockFarm, setFarm: mockSetFarm }),
}));

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

jest.mock('@/services/farm-service', () => ({
  ...jest.requireActual('@/services/farm-service'),
  saveSettings: jest.fn(),
  setListed: jest.fn(),
  geocodeMyFarm: jest.fn(),
  getMyFarm: jest.fn(),
  setFarmLocation: jest.fn(),
  setShowExactLocation: jest.fn(),
}));

const mockSave = jest.mocked(saveSettings);
const mockGeocode = jest.mocked(geocodeMyFarm);
const mockGetMyFarm = jest.mocked(getMyFarm);

beforeEach(() => {
  mockSave.mockReset();
  mockGeocode.mockReset();
  mockGetMyFarm.mockReset();
  mockGetMyFarm.mockImplementation(async () => mockFarm);
  mockFarm = farm;
  mockSetFarm.mockReset();
  mockSetFarm.mockImplementation((updated: Farm) => {
    mockFarm = updated;
  });
});

it('shows the farm’s stored details and nothing it can’t save', async () => {
  await render(<FarmSettings />);

  expect(screen.getByLabelText('Farm name')).toHaveDisplayValue('Maple Farm');
  expect(screen.getByLabelText('Contact person')).toHaveDisplayValue('Ana');
  expect(screen.getByLabelText('Phone')).toHaveDisplayValue('');
  expect(screen.getByLabelText('Contact email')).toHaveDisplayValue('maple@example.com');
  expect(screen.getByLabelText('Street address')).toHaveDisplayValue('1 Road');
  expect(screen.getByLabelText('City')).toHaveDisplayValue('Salinas');
  expect(screen.getByRole('button', { name: 'State: California' })).toBeOnTheScreen();
  expect(screen.getByLabelText('ZIP code')).toHaveDisplayValue('93901');
  expect(screen.getByLabelText('Description')).toHaveDisplayValue('Vegetables and herbs.');
  expect(screen.getByRole('switch', { name: 'Public farm profile' })).toBeDisabled();
  expect(screen.queryByText('Land area units')).toBeNull();
  expect(screen.queryByRole('switch', { name: 'Evidence updates' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
});

it('saves changed details together and shows they were saved', async () => {
  const updated = { ...farm, farm_name: 'Maple Hollow Farm', address_state: 'Oregon', address_zip: '97401' };
  mockSave.mockResolvedValue(updated);
  await render(<FarmSettings />);

  await fireEvent.changeText(screen.getByLabelText('Farm name'), 'Maple Hollow Farm');
  await fireEvent.press(screen.getByRole('button', { name: 'State: California' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Oregon' }));
  await fireEvent.changeText(screen.getByLabelText('ZIP code'), '97401');
  await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

  expect(mockSave).toHaveBeenCalledWith('farm-1', {
    farmName: 'Maple Hollow Farm', contactPerson: 'Ana', contactPhone: '', contactEmail: 'maple@example.com',
    street: '1 Road', city: 'Salinas', state: 'Oregon', zip: '97401', description: 'Vegetables and herbs.', timeZone: 'America/Los_Angeles',
  });
  expect(mockSetFarm).toHaveBeenCalledWith(updated);
  expect(await screen.findByText('Changes saved.')).toBeOnTheScreen();
  // The new address cleared the pin, so it's looked up again (farm map plan step 5).
  await waitFor(() => expect(mockGeocode).toHaveBeenCalledTimes(1));
});

describe('Map location', () => {
  const pinned: Farm = { ...farm, latitude: 36.6612, longitude: -121.6046, location_source: 'geocoded', location_precision: 'address', located_at: '2026-12-03T12:00:00Z' };

  it('shows a farm\'s pin and says where it came from', async () => {
    mockFarm = pinned;
    await render(<FarmSettings />);
    expect(screen.getByRole('header', { name: 'Map location' })).toBeOnTheScreen();
    expect(screen.getByText('This pin is from your address. Tap the map to move it.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Your farm’s pin' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Find my address on the map' })).toBeNull();
  });

  it('finds the saved address on the map for a farm without a pin', async () => {
    mockGeocode.mockImplementation(async () => {
      mockFarm = pinned;
      return { status: 'matched', point: { latitude: 36.6612, longitude: -121.6046 }, precision: 'address', matchedAddress: '1 ROAD, SALINAS, CA, 93901' };
    });
    await render(<FarmSettings />);
    expect(screen.getByText(/Your farm isn’t on the map yet/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Find my address on the map' }));
    expect(await screen.findByText(/We found 1 ROAD, SALINAS, CA, 93901/)).toBeOnTheScreen();
    expect(mockSetFarm).toHaveBeenCalledWith(pinned);
  });

  it('moves the pin where the farm taps or drags it', async () => {
    mockFarm = pinned;
    jest.mocked(setFarmLocation).mockResolvedValue({ latitude: 36.67, longitude: -121.61, source: 'farm', precision: 'farm', locatedAt: '2026-12-04T12:00:00Z' });
    await render(<FarmSettings />);
    await act(() => screen.getByRole('button', { name: 'Your farm’s pin' }).props.onDragEnd({ nativeEvent: { coordinate: { latitude: 36.67, longitude: -121.61 } } }));
    expect(setFarmLocation).toHaveBeenCalledWith(36.67, -121.61);
    expect(await screen.findByText('Your pin is saved.')).toBeOnTheScreen();
  });

  it('saves the exact-location choice, and shows a failure', async () => {
    jest.mocked(setShowExactLocation).mockResolvedValueOnce({ ...farm, show_exact_location: true })
      .mockRejectedValueOnce({ code: 'UNAVAILABLE', message: 'Unable to connect.', retryable: true });
    await render(<FarmSettings />);
    await fireEvent(screen.getByRole('switch', { name: 'Show my exact location on the public map' }), 'valueChange', true);
    expect(setShowExactLocation).toHaveBeenCalledWith('farm-1', true);
    expect(mockSetFarm).toHaveBeenCalledWith(expect.objectContaining({ show_exact_location: true }));
    await fireEvent(screen.getByRole('switch', { name: 'Show my exact location on the public map' }), 'valueChange', false);
    expect(await screen.findByText('Unable to connect.')).toBeOnTheScreen();
  });

  it('says to save a new address first, and doesn\'t look anything up when the address stays the same', async () => {
    mockSave.mockResolvedValue({ ...farm, farm_name: 'Maple Hollow Farm' });
    await render(<FarmSettings />);
    await fireEvent.changeText(screen.getByLabelText('City'), 'Monterey');
    expect(screen.getByText(/Save your new address first/)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('City'), 'Salinas ');
    expect(screen.queryByText(/Save your new address first/)).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Farm name'), 'Maple Hollow Farm');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Changes saved.')).toBeOnTheScreen();
    expect(mockGeocode).not.toHaveBeenCalled();
  });

  it('words each moment', () => {
    const none = { latitude: null, location_precision: null };
    expect(pinMessage({ kind: 'locating' }, none)).toBe('Finding your farm on the map…');
    expect(pinMessage({ kind: 'not_found' }, none)).toMatch(/Tap the map where your farm is/);
    expect(pinMessage({ kind: 'idle' }, { latitude: 1, location_precision: 'farm' })).toBe('This is the pin you placed. Tap the map to move it.');
    expect(pinMessage({ kind: 'matched', matchedAddress: '' }, none)).toMatch(/^We found your address\./);
  });
});

it('keeps Save unavailable while a field is invalid', async () => {
  await render(<FarmSettings />);

  await fireEvent.changeText(screen.getByLabelText('City'), ' ');
  expect(screen.getByText('City is required')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('City'), 'Salinas');
  await fireEvent.changeText(screen.getByLabelText('ZIP code'), '939');
  expect(screen.getByText('Enter a 5-digit ZIP or ZIP+4 code.')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('ZIP code'), '93901');
  await fireEvent.changeText(screen.getByLabelText('Farm name'), '');
  expect(screen.getByText('Farm name is required')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Farm name'), 'Maple Farm');
  await fireEvent.changeText(screen.getByLabelText('Phone'), '12');
  expect(screen.getByText('Please enter a valid phone number')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Contact email'), 'not-an-email');
  await fireEvent.changeText(screen.getByLabelText('Description'), 'x'.repeat(2001));
  expect(screen.getByText('Description must be at most 2000 characters')).toBeOnTheScreen();

  expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  expect(mockSave).not.toHaveBeenCalled();
});

it('shows a failed save and keeps the edits', async () => {
  mockSave.mockRejectedValue({ code: 'UNAVAILABLE', message: 'Unable to connect.', retryable: true });
  await render(<FarmSettings />);

  await fireEvent.changeText(screen.getByLabelText('Contact person'), 'Pat');
  await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to connect.');
  expect(screen.getByLabelText('Contact person')).toHaveDisplayValue('Pat');
  expect(mockSetFarm).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Retry save' })).toBeEnabled();
});


it('lets an approved farm opt into listing and updates its stored state', async () => {
  mockFarm = { ...farm, approval_status: true };
  jest.mocked(setListed).mockResolvedValue({ ...mockFarm, listed_status: true });
  await render(<FarmSettings />);
  expect(screen.getByRole('switch', { name: 'Public farm profile' })).toBeEnabled();
  await fireEvent(screen.getByRole('switch', { name: 'Public farm profile' }), 'valueChange', true);
  expect(setListed).toHaveBeenCalledWith(true);
  expect(mockSetFarm).toHaveBeenCalledWith(expect.objectContaining({ listed_status: true }));
});

it('explains why an unapproved farm cannot list itself', async () => {
  await render(<FarmSettings />);
  expect(screen.getByRole('switch', { name: 'Public farm profile' })).toBeDisabled();
  expect(screen.getByText('You can list your farm once an administrator approves it.')).toBeOnTheScreen();
});

it('says who sees the street address and contact details (api.md §6.25)', async () => {
  await render(<FarmSettings />);
  expect(screen.getByText(/Your public profile shows only your city and state\. Volunteers signed up for your opportunities, and members picking up something they redeemed, also see your street address and contact details/)).toBeOnTheScreen();
});

it('warns before changing the zone and saves the selection', async () => {
  mockSave.mockResolvedValue({ ...farm, time_zone: 'America/Phoenix' });
  await render(<FarmSettings />);
  await fireEvent.press(screen.getByRole('button', { name: 'Select farm time zone' }));
  expect(screen.getByRole('radio', { name: 'Pacific', checked: true })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('radio', { name: 'Arizona (no daylight saving)' }));
  expect(screen.getByText(/keeps existing opportunities at the same instant/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
  expect(mockSave).toHaveBeenCalledWith('farm-1', expect.objectContaining({ timeZone: 'America/Phoenix' }));
});
