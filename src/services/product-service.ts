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
  /** Shown to members; null when there's none. */
  description: string | null;
  /** How many are left; null for no limit. Each redemption lowers it. */
  quantity: number | null;
  /** Marked sold out by the farm, whatever the quantity. */
  soldOut: boolean;
}

export interface ProductInput {
  name: string;
  category: ProductCategory;
  tokenValue: number;
  /** Blank for none. */
  description?: string;
  /** Null or left out for no limit. */
  quantity?: number | null;
  soldOut?: boolean;
}

/** Whether members see the product as sold out: marked, or none left. */
export function isSoldOut(product: Pick<Product, 'quantity' | 'soldOut'>): boolean {
  return product.soldOut || product.quantity === 0;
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
export const MAX_PRODUCT_DESCRIPTION_LENGTH = 500;

const COLUMNS = 'id, name, category, token_value, description, quantity, sold_out';

type ProductRow = Pick<
  Tables<'products'>,
  'id' | 'name' | 'category' | 'token_value' | 'description' | 'quantity' | 'sold_out'
>;

type ProductServiceClient = Pick<typeof supabase, 'from'>;

const notFoundError: AppError = {
  code: 'NOT_FOUND',
  message: 'That product could not be found.',
  retryable: false,
};

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    tokenValue: row.token_value,
    description: row.description ?? null,
    quantity: row.quantity ?? null,
    soldOut: row.sold_out ?? false,
  };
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
  const description = input.description?.trim() ?? '';
  if (description.length > MAX_PRODUCT_DESCRIPTION_LENGTH) {
    throw invalid('description', `Description must be at most ${MAX_PRODUCT_DESCRIPTION_LENGTH} characters`);
  }
  const quantity = input.quantity ?? null;
  if (quantity !== null && (!Number.isInteger(quantity) || quantity < 0)) {
    throw invalid('quantity', 'Quantity must be a whole number, zero or more, or blank for no limit');
  }

  return {
    name,
    category: input.category,
    token_value: input.tokenValue,
    description: description || null,
    quantity,
    sold_out: input.soldOut ?? false,
  };
}

// A product that has been redeemed can't be deleted: the ledger points to it
// (23503). The farm can mark it sold out instead.
const redeemedError: AppError = {
  code: 'CONFLICT',
  message: 'This product has been redeemed, so it can’t be removed. Mark it sold out instead.',
  retryable: false,
};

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

    if (result.error?.code === '23503') {
      throw redeemedError;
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
