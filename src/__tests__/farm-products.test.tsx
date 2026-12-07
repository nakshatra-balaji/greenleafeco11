import { fireEvent, render, screen } from '@testing-library/react-native';

import { FarmProducts } from '@/components/farm-products';
import {
  createProduct,
  deleteProduct,
  listMyProducts,
  updateProduct,
  type Product,
} from '@/services/product-service';

// The dashboard's products section: list, add, edit, and remove the farm's products.
jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ farm: { id: 'farm-1', farm_name: 'Maple Farm' } }),
}));

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

jest.mock('@/services/product-service', () => ({
  ...jest.requireActual('@/services/product-service'),
  listMyProducts: jest.fn(),
  createProduct: jest.fn(),
  updateProduct: jest.fn(),
  deleteProduct: jest.fn(),
}));

const mockList = jest.mocked(listMyProducts);
const mockCreate = jest.mocked(createProduct);
const mockUpdate = jest.mocked(updateProduct);
const mockDelete = jest.mocked(deleteProduct);

const eggs: Product = { id: 'p-eggs', name: 'Eggs (dozen)', category: 'eggs', tokenValue: 4 };
const honey: Product = { id: 'p-honey', name: 'Wildflower Honey', category: 'honey', tokenValue: 1 };

beforeEach(() => {
  for (const mock of [mockList, mockCreate, mockUpdate, mockDelete]) mock.mockReset();
});

async function fillForm(name: string, category: string, tokenValue: string) {
  await fireEvent.changeText(screen.getByLabelText('Product name'), name);
  await fireEvent.press(screen.getByRole('button', { name: /^Category:/ }));
  await fireEvent.press(screen.getByRole('radio', { name: category }));
  await fireEvent.changeText(screen.getByLabelText('Token value'), tokenValue);
}

it('shows an empty state, then adds a product once the form is complete', async () => {
  mockList.mockResolvedValue([]);
  mockCreate.mockResolvedValue({ id: 'p-1', name: 'Heirloom Tomatoes', category: 'vegetables', tokenValue: 5 });
  await render(<FarmProducts />);

  expect(await screen.findByText('No products yet')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: '＋ Add a product' }));
  expect(screen.getByRole('button', { name: 'Add product' })).toBeDisabled();

  await fillForm('Heirloom Tomatoes', 'Vegetables', '5');
  await fireEvent.press(screen.getByRole('button', { name: 'Add product' }));

  expect(mockCreate).toHaveBeenCalledWith('farm-1', { name: 'Heirloom Tomatoes', category: 'vegetables', tokenValue: 5 });
  expect(await screen.findByText('Heirloom Tomatoes')).toBeOnTheScreen();
  expect(screen.getByText('Vegetables · 5 tokens')).toBeOnTheScreen();
  expect(screen.queryByText('No products yet')).toBeNull();
});

it('lists products with their category and token value', async () => {
  mockList.mockResolvedValue([eggs, honey]);
  await render(<FarmProducts />);

  expect(await screen.findByText('Eggs (dozen)')).toBeOnTheScreen();
  expect(screen.getByText('Eggs · 4 tokens')).toBeOnTheScreen();
  expect(screen.getByText('Honey · 1 token')).toBeOnTheScreen();
});

it('edits a product and shows the server’s field errors', async () => {
  mockList.mockResolvedValue([eggs]);
  mockUpdate.mockRejectedValueOnce({
    code: 'VALIDATION_FAILED',
    message: 'Please check the product details.',
    fieldErrors: { tokenValue: 'Token value must be a whole number of at least 1.' },
    retryable: false,
  });
  mockUpdate.mockResolvedValueOnce({ ...eggs, tokenValue: 6 });
  await render(<FarmProducts />);

  await fireEvent.press(await screen.findByRole('button', { name: 'Edit Eggs (dozen)' }));
  expect(screen.getByLabelText('Product name')).toHaveDisplayValue('Eggs (dozen)');
  expect(screen.getByRole('button', { name: 'Category: Eggs' })).toBeOnTheScreen();

  await fireEvent.changeText(screen.getByLabelText('Token value'), '0');
  await fireEvent.press(screen.getByRole('button', { name: 'Save product' }));
  expect(await screen.findByText('Token value must be a whole number of at least 1.')).toBeOnTheScreen();

  await fireEvent.changeText(screen.getByLabelText('Token value'), '6');
  await fireEvent.press(screen.getByRole('button', { name: 'Save product' }));
  expect(mockUpdate).toHaveBeenLastCalledWith('p-eggs', { name: 'Eggs (dozen)', category: 'eggs', tokenValue: 6 });
  expect(await screen.findByText('Eggs · 6 tokens')).toBeOnTheScreen();
});

it('removes a product only after confirming', async () => {
  mockList.mockResolvedValue([eggs, honey]);
  mockDelete.mockResolvedValue(undefined);
  await render(<FarmProducts />);

  await fireEvent.press(await screen.findByRole('button', { name: 'Remove Eggs (dozen)' }));
  expect(screen.getByText('Remove Eggs (dozen)?')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Keep product' }));
  expect(mockDelete).not.toHaveBeenCalled();
  expect(screen.getByText('Eggs (dozen)')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Remove Eggs (dozen)' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm removing Eggs (dozen)' }));
  expect(mockDelete).toHaveBeenCalledWith('p-eggs');
  expect(screen.queryByText('Eggs (dozen)')).toBeNull();
  expect(screen.getByText('Wildflower Honey')).toBeOnTheScreen();
});

it('keeps the product when removing fails', async () => {
  mockList.mockResolvedValue([eggs]);
  mockDelete.mockRejectedValue({ code: 'NOT_FOUND', message: 'That product could not be found.', retryable: false });
  await render(<FarmProducts />);

  await fireEvent.press(await screen.findByRole('button', { name: 'Remove Eggs (dozen)' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm removing Eggs (dozen)' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('That product could not be found.');
  await fireEvent.press(screen.getByRole('button', { name: 'Keep product' }));
  expect(screen.getByText('Eggs (dozen)')).toBeOnTheScreen();
});

it('shows a loading failure and tries again', async () => {
  mockList.mockRejectedValueOnce({ code: 'UNAVAILABLE', message: 'Unable to connect.', retryable: true });
  mockList.mockResolvedValueOnce([honey]);
  await render(<FarmProducts />);

  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to connect.');
  expect(screen.queryByRole('button', { name: '＋ Add a product' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Wildflower Honey')).toBeOnTheScreen();
  expect(mockList).toHaveBeenCalledTimes(2);
});
