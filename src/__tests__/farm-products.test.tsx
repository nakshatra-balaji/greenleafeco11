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

const details = { description: null, quantity: null, soldOut: false };
const eggs: Product = { id: 'p-eggs', name: 'Eggs (dozen)', category: 'eggs', tokenValue: 4, ...details };
const honey: Product = { id: 'p-honey', name: 'Wildflower Honey', category: 'honey', tokenValue: 1, ...details };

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
  mockCreate.mockResolvedValue({ id: 'p-1', name: 'Heirloom Tomatoes', category: 'vegetables', tokenValue: 5, ...details });
  await render(<FarmProducts />);

  expect(await screen.findByText('No products yet')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: '＋ Add a product' }));
  expect(screen.getByRole('button', { name: 'Add product' })).toBeDisabled();

  await fillForm('Heirloom Tomatoes', 'Vegetables', '5');
  await fireEvent.press(screen.getByRole('button', { name: 'Add product' }));

  expect(mockCreate).toHaveBeenCalledWith('farm-1', {
    name: 'Heirloom Tomatoes', category: 'vegetables', tokenValue: 5, description: '', quantity: null, soldOut: false,
  });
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
  expect(mockUpdate).toHaveBeenLastCalledWith('p-eggs', {
    name: 'Eggs (dozen)', category: 'eggs', tokenValue: 6, description: '', quantity: null, soldOut: false,
  });
  expect(await screen.findByText('Eggs · 6 tokens')).toBeOnTheScreen();
});

it('lists the description, how many are left, and Sold out', async () => {
  mockList.mockResolvedValue([
    { ...eggs, description: 'Brown and blue eggs.', quantity: 3 },
    { ...honey, quantity: 0 },
    { id: 'p-herbs', name: 'Herb Bundle', category: 'herbs', tokenValue: 2, description: null, quantity: 5, soldOut: true },
  ]);
  await render(<FarmProducts />);

  expect(await screen.findByText('Brown and blue eggs.')).toBeOnTheScreen();
  expect(screen.getByText('Eggs · 4 tokens · 3 left')).toBeOnTheScreen();
  // None left, or marked sold out with some left: both show Sold out.
  expect(screen.getByText('Honey · 1 token · Sold out')).toBeOnTheScreen();
  expect(screen.getByText('Herbs · 2 tokens · Sold out')).toBeOnTheScreen();
});

it('saves a description, a quantity, and Sold out', async () => {
  mockList.mockResolvedValue([eggs]);
  mockUpdate.mockResolvedValue({ ...eggs, description: 'Brown eggs.', quantity: 12, soldOut: true });
  await render(<FarmProducts />);

  await fireEvent.press(await screen.findByRole('button', { name: 'Edit Eggs (dozen)' }));
  expect(screen.getByLabelText('Quantity (optional)')).toHaveDisplayValue('');
  await fireEvent.changeText(screen.getByLabelText('Description (optional)'), 'Brown eggs.');
  await fireEvent.changeText(screen.getByLabelText('Quantity (optional)'), '12');
  await fireEvent(screen.getByLabelText('Sold out'), 'valueChange', true);
  await fireEvent.press(screen.getByRole('button', { name: 'Save product' }));

  expect(mockUpdate).toHaveBeenCalledWith('p-eggs', {
    name: 'Eggs (dozen)', category: 'eggs', tokenValue: 4, description: 'Brown eggs.', quantity: 12, soldOut: true,
  });
  expect(await screen.findByText('Eggs · 4 tokens · Sold out')).toBeOnTheScreen();
});

it('fills the form from the product, and a blank quantity means no limit', async () => {
  mockList.mockResolvedValue([{ ...eggs, description: 'Brown eggs.', quantity: 3, soldOut: true }]);
  mockUpdate.mockResolvedValue(eggs);
  await render(<FarmProducts />);

  await fireEvent.press(await screen.findByRole('button', { name: 'Edit Eggs (dozen)' }));
  expect(screen.getByLabelText('Description (optional)')).toHaveDisplayValue('Brown eggs.');
  expect(screen.getByLabelText('Quantity (optional)')).toHaveDisplayValue('3');
  expect(screen.getByLabelText('Sold out')).toHaveProp('value', true);

  await fireEvent.changeText(screen.getByLabelText('Quantity (optional)'), ' ');
  await fireEvent.press(screen.getByRole('button', { name: 'Save product' }));
  expect(mockUpdate).toHaveBeenCalledWith('p-eggs', expect.objectContaining({ quantity: null, soldOut: true }));
});

it('flags a description over 500 characters before saving', async () => {
  mockList.mockResolvedValue([eggs]);
  await render(<FarmProducts />);

  await fireEvent.press(await screen.findByRole('button', { name: 'Edit Eggs (dozen)' }));
  await fireEvent.changeText(screen.getByLabelText('Description (optional)'), 'x'.repeat(501));
  expect(screen.getByText('Description must be at most 500 characters')).toBeOnTheScreen();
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

it('says why a redeemed product can’t be removed', async () => {
  mockList.mockResolvedValue([eggs]);
  mockDelete.mockRejectedValue({
    code: 'CONFLICT',
    message: 'This product has been redeemed, so it can’t be removed. Mark it sold out instead.',
    retryable: false,
  });
  await render(<FarmProducts />);

  await fireEvent.press(await screen.findByRole('button', { name: 'Remove Eggs (dozen)' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm removing Eggs (dozen)' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(/Mark it sold out instead\.$/);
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
