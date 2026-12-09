import { createProductService, isSoldOut, PRODUCT_CATEGORIES } from '@/services/product-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';
import { Constants } from '@/types/database';

jest.mock('@/lib/supabase', () => ({
  supabase: {},
}));

const row = { id: 'product-id', name: 'Heirloom Tomatoes', category: 'vegetables' as const, token_value: 5, description: null, quantity: null, sold_out: false };
const product = { id: 'product-id', name: 'Heirloom Tomatoes', category: 'vegetables', tokenValue: 5, description: null, quantity: null, soldOut: false };
// What a product without a description, a quantity, or Sold out sends.
const noDetails = { description: null, quantity: null, sold_out: false };
const input = { name: '  Heirloom Tomatoes  ', category: 'vegetables' as const, tokenValue: 5 };

describe('productService', () => {
  describe('listMyProducts', () => {
    it("returns the farm's products sorted by name, without database columns", async () => {
      const fake = createFakeSupabaseClient();
      fake.query.order.mockResolvedValue({
        data: [row, { id: 'p2', name: 'Maple Syrup', category: 'other', token_value: 12, description: 'Grade A.', quantity: 0, sold_out: true }],
        error: null,
      });
      const service = createProductService(fake.client);

      await expect(service.listMyProducts()).resolves.toEqual([
        product,
        { id: 'p2', name: 'Maple Syrup', category: 'other', tokenValue: 12, description: 'Grade A.', quantity: 0, soldOut: true },
      ]);
      expect(fake.from).toHaveBeenCalledWith('products');
      expect(fake.query.select).toHaveBeenCalledWith('id, name, category, token_value, description, quantity, sold_out');
      expect(fake.query.order).toHaveBeenCalledWith('name');
    });

    it('maps query failures', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.order.mockResolvedValue({ data: null, error: { code: '42501', message: 'permission denied' } });

      await expect(createProductService(fake.client).listMyProducts()).rejects.toMatchObject({
        code: 'FORBIDDEN',
      });
    });
  });

  describe('createProduct', () => {
    it('adds a trimmed product to the farm and returns it', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.single.mockResolvedValue({ data: row, error: null });
      const service = createProductService(fake.client);

      await expect(service.createProduct('farm-id', input)).resolves.toEqual(product);
      expect(fake.query.insert).toHaveBeenCalledWith({
        farm_id: 'farm-id',
        name: 'Heirloom Tomatoes',
        category: 'vegetables',
        token_value: 5,
        ...noDetails,
      });
    });

    it('sends a trimmed description, the quantity, and Sold out', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.single.mockResolvedValue({ data: { ...row, description: 'Ripe.', quantity: 4, sold_out: true }, error: null });
      const service = createProductService(fake.client);

      await expect(service.createProduct('farm-id', { ...input, description: '  Ripe.  ', quantity: 4, soldOut: true })).resolves.toEqual({
        ...product, description: 'Ripe.', quantity: 4, soldOut: true,
      });
      expect(fake.query.insert).toHaveBeenCalledWith(expect.objectContaining({ description: 'Ripe.', quantity: 4, sold_out: true }));
    });

    it('sends a blank description as none, and accepts a 500-character one and a quantity of zero', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.single.mockResolvedValue({ data: row, error: null });
      const service = createProductService(fake.client);

      await service.createProduct('farm-id', { ...input, description: '   ' });
      expect(fake.query.insert).toHaveBeenLastCalledWith(expect.objectContaining({ description: null }));
      await service.createProduct('farm-id', { ...input, description: 'x'.repeat(500), quantity: 0 });
      expect(fake.query.insert).toHaveBeenLastCalledWith(expect.objectContaining({ description: 'x'.repeat(500), quantity: 0 }));
    });

    it.each([
      ['a blank name', { ...input, name: '   ' }, 'name'],
      ['a name over 80 characters', { ...input, name: 'x'.repeat(81) }, 'name'],
      ['an unknown category', { ...input, category: 'gadgets' as never }, 'category'],
      ['a token value of zero', { ...input, tokenValue: 0 }, 'tokenValue'],
      ['a negative token value', { ...input, tokenValue: -3 }, 'tokenValue'],
      ['a fractional token value', { ...input, tokenValue: 2.5 }, 'tokenValue'],
      ['a description over 500 characters', { ...input, description: 'x'.repeat(501) }, 'description'],
      ['a negative quantity', { ...input, quantity: -1 }, 'quantity'],
      ['a fractional quantity', { ...input, quantity: 1.5 }, 'quantity'],
      ['a quantity that isn\'t a number', { ...input, quantity: Number.NaN }, 'quantity'],
    ])('rejects %s without calling Supabase', async (_label, bad, field) => {
      const fake = createFakeSupabaseClient();
      const service = createProductService(fake.client);

      await expect(service.createProduct('farm-id', bad)).rejects.toMatchObject({
        code: 'VALIDATION_FAILED',
        fieldErrors: { [field]: expect.any(String) },
      });
      expect(fake.from).not.toHaveBeenCalled();
    });

    it('accepts an 80-character name and any positive token value', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.single.mockResolvedValue({ data: row, error: null });
      const service = createProductService(fake.client);

      await service.createProduct('farm-id', { ...input, name: 'x'.repeat(80), tokenValue: 100000 });

      expect(fake.query.insert).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'x'.repeat(80), token_value: 100000 }),
      );
    });

    it('maps a database rejection to a validation error', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.single.mockResolvedValue({
        data: null,
        error: { code: '23514', message: 'violates check constraint "products_token_value_check"' },
      });

      await expect(createProductService(fake.client).createProduct('farm-id', input)).rejects.toMatchObject({
        code: 'VALIDATION_FAILED',
      });
    });

    it('maps network failures', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.single.mockRejectedValue(new TypeError('Failed to fetch'));

      await expect(createProductService(fake.client).createProduct('farm-id', input)).rejects.toMatchObject({
        code: 'UNAVAILABLE',
      });
    });
  });

  describe('updateProduct', () => {
    it('changes the product, including its description, quantity, and Sold out', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.maybeSingle.mockResolvedValue({ data: { ...row, token_value: 6 }, error: null });
      const service = createProductService(fake.client);

      await expect(service.updateProduct('product-id', { ...input, tokenValue: 6 })).resolves.toEqual({
        ...product,
        tokenValue: 6,
      });
      expect(fake.query.update).toHaveBeenCalledWith({
        name: 'Heirloom Tomatoes',
        category: 'vegetables',
        token_value: 6,
        ...noDetails,
      });
      expect(fake.query.eq).toHaveBeenCalledWith('id', 'product-id');
    });

    it("reports a product that isn't the farm's as not found", async () => {
      const fake = createFakeSupabaseClient();
      fake.query.maybeSingle.mockResolvedValue({ data: null, error: null });

      await expect(createProductService(fake.client).updateProduct('other-id', input)).rejects.toMatchObject({
        code: 'NOT_FOUND',
      });
    });

    it('rejects invalid input without calling Supabase', async () => {
      const fake = createFakeSupabaseClient();

      await expect(
        createProductService(fake.client).updateProduct('product-id', { ...input, tokenValue: 0 }),
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
      expect(fake.from).not.toHaveBeenCalled();
    });
  });

  describe('deleteProduct', () => {
    it('deletes the product', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.select.mockResolvedValue({ data: [{ id: 'product-id' }], error: null });
      const service = createProductService(fake.client);

      await expect(service.deleteProduct('product-id')).resolves.toBeUndefined();
      expect(fake.query.delete).toHaveBeenCalled();
      expect(fake.query.eq).toHaveBeenCalledWith('id', 'product-id');
    });

    it('says a redeemed product can\'t be removed, and to mark it sold out instead', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.select.mockResolvedValue({ data: null, error: { code: '23503', message: 'violates foreign key constraint' } });

      await expect(createProductService(fake.client).deleteProduct('product-id')).rejects.toMatchObject({
        code: 'CONFLICT',
        message: expect.stringMatching(/redeemed.*Mark it sold out instead\.$/),
      });
    });

    it("reports a product that isn't the farm's as not found", async () => {
      const fake = createFakeSupabaseClient();
      fake.query.select.mockResolvedValue({ data: [], error: null });

      await expect(createProductService(fake.client).deleteProduct('other-id')).rejects.toMatchObject({
        code: 'NOT_FOUND',
      });
    });
  });

  it('counts a product as sold out when marked or when none are left', () => {
    expect(isSoldOut({ quantity: null, soldOut: false })).toBe(false);
    expect(isSoldOut({ quantity: 3, soldOut: false })).toBe(false);
    expect(isSoldOut({ quantity: 0, soldOut: false })).toBe(true);
    expect(isSoldOut({ quantity: 3, soldOut: true })).toBe(true);
  });

  it('lists every database category, in order, with a label for each', () => {
    // Compared with the generated enum, so a new category in a migration fails here until it has a label.
    expect(PRODUCT_CATEGORIES.map((category) => category.value)).toEqual(
      Constants.public.Enums.product_category,
    );
    expect(PRODUCT_CATEGORIES.every((category) => category.label.length > 0)).toBe(true);
  });
});
