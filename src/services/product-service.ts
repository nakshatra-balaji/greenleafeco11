import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { mapError } from '@/services/errors';
import type { Enums, Tables } from '@/types/database';

export type ProductCategory = Enums<'product_category'>;

/** A farm's product, priced in that farm's tokens (docs/data-model.md, products). */
export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  /** How many of the farm's tokens the product can be exchanged for. */
  tokenValue: number;
}

export interface ProductInput {
  name: string;
  category: ProductCategory;
  tokenValue: number;
}

/** The categories in display order, with their labels, for pickers. */
export const PRODUCT_CATEGORIES: { value: ProductCategory; label: string }[] = [
  { value: 'vegetables', label: 'Vegetables' },
  { value: 'fruits', label: 'Fruits' },
  { value: 'grains', label: 'Grains' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'eggs', label: 'Eggs' },
  { value: 'honey', label: 'Honey' },
  { value: 'herbs', label: 'Herbs' },
  { value: 'flowers', label: 'Flowers' },
  { value: 'meat', label: 'Meat' },
  { value: 'poultry', label: 'Poultry' },
  { value: 'other', label: 'Other' },
];

export const MAX_PRODUCT_NAME_LENGTH = 80;

const COLUMNS = 'id, name, category, token_value';

type ProductRow = Pick<Tables<'products'>, 'id' | 'name' | 'category' | 'token_value'>;

type ProductServiceClient = Pick<typeof supabase, 'from'>;

const notFoundError: AppError = {
  code: 'NOT_FOUND',
  message: 'That product could not be found.',
  retryable: false,
};

function toProduct(row: ProductRow): Product {
  return { id: row.id, name: row.name, category: row.category, tokenValue: row.token_value };
}

function invalid(field: keyof ProductInput, message: string): AppError {
  return {
    code: 'VALIDATION_FAILED',
    message: 'Please check the product details.',
    fieldErrors: { [field]: message },
    retryable: false,
  };
}

/**
 * Checks a product before it's sent, so obvious mistakes fail without a round
 * trip. The database enforces the name, category, and token value rules too.
 */
function toRow(input: ProductInput): Omit<ProductRow, 'id'> {
  const name = input.name.trim();

  if (!name) {
    throw invalid('name', 'Product name is required');
  }
  if (name.length > MAX_PRODUCT_NAME_LENGTH) {
    throw invalid('name', `Product name must be at most ${MAX_PRODUCT_NAME_LENGTH} characters`);
  }
  if (!PRODUCT_CATEGORIES.some((category) => category.value === input.category)) {
    throw invalid('category', 'Choose a category');
  }
  if (!Number.isInteger(input.tokenValue) || input.tokenValue <= 0) {
    throw invalid('tokenValue', 'Token value must be a whole number greater than zero');
  }

  return { name, category: input.category, token_value: input.tokenValue };
}

export function createProductService(client: ProductServiceClient) {
  async function listMyProducts(): Promise<Product[]> {
    let result;

    try {
      // The access rules return only the signed-in farm's products.
      result = await client.from('products').select(COLUMNS).order('name');
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      throw mapError(result.error);
    }

    return (result.data ?? []).map(toProduct);
  }

  async function createProduct(farmId: string, input: ProductInput): Promise<Product> {
    const row = toRow(input);
    let result;

    try {
      result = await client
        .from('products')
        .insert({ farm_id: farmId, ...row })
        .select(COLUMNS)
        .single();
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      throw mapError(result.error);
    }

    return toProduct(result.data);
  }

  async function updateProduct(id: string, input: ProductInput): Promise<Product> {
    const row = toRow(input);
    let result;

    try {
      result = await client.from('products').update(row).eq('id', id).select(COLUMNS).maybeSingle();
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      throw mapError(result.error);
    }

    // The access rules hide other farms' products, so an update that matches
    // nothing succeeds without an error. Treat it as not found.
    if (!result.data) {
      throw notFoundError;
    }

    return toProduct(result.data);
  }

  async function deleteProduct(id: string): Promise<void> {
    let result;

    try {
      result = await client.from('products').delete().eq('id', id).select('id');
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      throw mapError(result.error);
    }

    // As with updates, deleting a product the caller can't see removes nothing.
    if (!result.data?.length) {
      throw notFoundError;
    }
  }

  return { listMyProducts, createProduct, updateProduct, deleteProduct };
}

const defaultProductService = createProductService(supabase);

export const { listMyProducts, createProduct, updateProduct, deleteProduct } =
  defaultProductService;
