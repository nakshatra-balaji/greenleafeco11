import { createTokenService, FARM_REDEMPTIONS_PAGE_SIZE, TOKEN_HISTORY_PAGE_SIZE } from '@/services/token-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

// Admin and volunteering plan entry 6.1: a member's tokens, per farm; and
// redeeming products, with the farm's side of handing them over (api.md
// §6.8, §6.23, §6.24).

const FARM_ID = '0f8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a34';

function historyRow(index: number, extra: Record<string, unknown> = {}) {
  return {
    id: `${String(index).padStart(8, '0')}-6c1d-4e6f-9a7b-2d5c8e1f0a34`,
    kind: 'credit',
    amount: 25,
    // Microseconds, as the database sends them.
    created_at: `2026-11-${String((index % 28) + 1).padStart(2, '0')}T12:00:00.654321+00:00`,
    farm_public_id: FARM_ID,
    farm_name: 'Fern Valley Farm',
    opportunity_title: 'Harvest day',
    product_name: null,
    quantity: null,
    handed_over_at: null,
    ...extra,
  };
}

const PRODUCT_ID = '5a8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a34';
const REQUEST_ID = '6b8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a34';

function redemptionRow(index: number, extra: Record<string, unknown> = {}) {
  return {
    exchange_id: `${String(index).padStart(8, '0')}-7c1d-4e6f-9a7b-2d5c8e1f0a34`,
    member_name: 'Morgan Member',
    product_name: 'Herb Bundle',
    quantity: 1,
    created_at: `2026-12-${String((index % 28) + 1).padStart(2, '0')}T12:00:00.123456+00:00`,
    handed_over_at: null,
    ...extra,
  };
}

describe('tokenService', () => {
  describe('listMyBalances', () => {
    it('gives the member\'s balance at each farm, with the farm for its page', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: [
          { farm_public_id: FARM_ID, farm_name: 'Fern Valley Farm', farm_city: 'Salinas', farm_state: 'California', token_balance: 25 },
          { farm_public_id: '1a8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a35', farm_name: 'Willow Creek Orchard', farm_city: null, farm_state: null, token_balance: 0 },
        ],
        error: null,
      });

      await expect(createTokenService(fake.client).listMyBalances()).resolves.toEqual([
        { farm: { publicId: FARM_ID, name: 'Fern Valley Farm', city: 'Salinas', state: 'California' }, balance: 25 },
        { farm: { publicId: '1a8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a35', name: 'Willow Creek Orchard', city: null, state: null }, balance: 0 },
      ]);
      expect(fake.rpc).toHaveBeenCalledWith('my_token_balances');
    });

    it('passes on a connection failure', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockRejectedValue(new TypeError('Network request failed'));
      await expect(createTokenService(fake.client).listMyBalances()).rejects.toMatchObject({ code: 'UNAVAILABLE', retryable: true });
    });
  });

  describe('listMyHistory', () => {
    it('maps each row, a credit with its opportunity and an exchange with its product', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: [historyRow(1), historyRow(2, { kind: 'exchange', amount: -8, opportunity_title: null, product_name: 'Wildflower Honey', quantity: 1 })],
        error: null,
      });

      const page = await createTokenService(fake.client).listMyHistory();

      expect(fake.rpc).toHaveBeenCalledWith('my_token_history', {
        p_limit: TOKEN_HISTORY_PAGE_SIZE + 1, p_before_created_at: undefined, p_before_id: undefined,
      });
      expect(page.entries).toEqual([
        {
          id: historyRow(1).id, kind: 'credit', amount: 25, createdAt: historyRow(1).created_at,
          farm: { publicId: FARM_ID, name: 'Fern Valley Farm' }, opportunityTitle: 'Harvest day', productName: null, quantity: null,
          handedOverAt: null,
        },
        expect.objectContaining({ kind: 'exchange', amount: -8, productName: 'Wildflower Honey', quantity: 1, opportunityTitle: null }),
      ]);
      expect(page.nextBefore).toBeNull();
    });

    it('returns a cursor that resumes exactly after the last row of a full page', async () => {
      const first = createFakeSupabaseClient();
      first.rpc.mockResolvedValue({ data: Array.from({ length: TOKEN_HISTORY_PAGE_SIZE + 1 }, (_, i) => historyRow(i + 1)), error: null });
      const page = await createTokenService(first.client).listMyHistory();
      expect(page.entries).toHaveLength(TOKEN_HISTORY_PAGE_SIZE);

      const second = createFakeSupabaseClient();
      second.rpc.mockResolvedValue({ data: [], error: null });
      await createTokenService(second.client).listMyHistory({ before: page.nextBefore! });
      const last = historyRow(TOKEN_HISTORY_PAGE_SIZE);
      expect(second.rpc).toHaveBeenCalledWith('my_token_history', {
        p_limit: TOKEN_HISTORY_PAGE_SIZE + 1, p_before_created_at: last.created_at, p_before_id: last.id,
      });
    });

    it('refuses a cursor it didn\'t make before calling Supabase', async () => {
      const fake = createFakeSupabaseClient();
      await expect(createTokenService(fake.client).listMyHistory({ before: 'nope' })).rejects.toMatchObject({
        code: 'VALIDATION_FAILED', fieldErrors: { before: expect.any(String) },
      });
      expect(fake.rpc).not.toHaveBeenCalled();
    });
  });

  describe('listWalletProducts', () => {
    it('gives the farm\'s products for the wallet, with Sold out and never a count', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: [{ public_id: PRODUCT_ID, name: 'Herb Bundle', description: null, category: 'herbs', token_value: 3, sold_out: true }],
        error: null,
      });

      await expect(createTokenService(fake.client).listWalletProducts(FARM_ID)).resolves.toEqual([
        { publicId: PRODUCT_ID, name: 'Herb Bundle', description: null, category: 'herbs', tokenValue: 3, soldOut: true },
      ]);
      expect(fake.rpc).toHaveBeenCalledWith('farm_wallet_products', { p_farm_public_id: FARM_ID });
    });

    it('gives none when the database returns nothing', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: null, error: null });
      await expect(createTokenService(fake.client).listWalletProducts(FARM_ID)).resolves.toEqual([]);
    });
  });

  describe('redeemProduct', () => {
    it('redeems one at the price shown, with the request ID, and gives the new balance', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: [{ exchange_id: 'ex-1', amount: -3, token_balance: 7, created_at: '2026-12-08T12:00:00Z' }],
        error: null,
      });

      await expect(createTokenService(fake.client).redeemProduct({ productPublicId: PRODUCT_ID, tokenValue: 3, requestId: REQUEST_ID }))
        .resolves.toEqual({ exchangeId: 'ex-1', amount: -3, balance: 7, createdAt: '2026-12-08T12:00:00Z' });
      expect(fake.rpc).toHaveBeenCalledWith('exchange_tokens_for_product', {
        p_product_public_id: PRODUCT_ID, p_quantity: 1, p_token_value: 3, p_request_id: REQUEST_ID,
      });
    });

    it.each([
      ['sold out', { code: 'GL003', message: 'Sold out' }, { code: 'CAPACITY_REACHED', message: 'This product is sold out.' }],
      ['short of tokens', { code: 'GL004', message: 'You need 2 more tokens' }, { code: 'INVALID_STATE_TRANSITION', message: 'You need 2 more tokens.' }],
      ['a changed price', { code: 'GL005', message: 'The price has changed to 4 tokens' }, { code: 'CONFLICT', message: 'The price has changed to 4 tokens. Check it and try again.' }],
      ['a product that is gone', { code: 'P0002', message: 'Product not found' }, { code: 'NOT_FOUND', message: 'This product isn’t available any more.' }],
      ['an account that isn\'t a member', { code: '42501', message: 'Community member account required' }, { code: 'FORBIDDEN' }],
    ])('explains a refusal: %s', async (_label, error, expected) => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: null, error });
      await expect(createTokenService(fake.client).redeemProduct({ productPublicId: PRODUCT_ID, tokenValue: 3, requestId: REQUEST_ID }))
        .rejects.toMatchObject({ ...expected, retryable: false });
    });

    it('treats an empty answer as a failure to try again, and passes on a connection failure', async () => {
      const empty = createFakeSupabaseClient();
      empty.rpc.mockResolvedValue({ data: [], error: null });
      await expect(createTokenService(empty.client).redeemProduct({ productPublicId: PRODUCT_ID, tokenValue: 3, requestId: REQUEST_ID }))
        .rejects.toMatchObject({ code: 'UNKNOWN', retryable: true });

      const offline = createFakeSupabaseClient();
      offline.rpc.mockRejectedValue(new TypeError('Network request failed'));
      await expect(createTokenService(offline.client).redeemProduct({ productPublicId: PRODUCT_ID, tokenValue: 3, requestId: REQUEST_ID, quantity: 2 }))
        .rejects.toMatchObject({ code: 'UNAVAILABLE', retryable: true });
      expect(offline.rpc).toHaveBeenCalledWith('exchange_tokens_for_product', expect.objectContaining({ p_quantity: 2 }));
    });
  });

  describe('listFarmRedemptions', () => {
    it('lists the waiting ones, and resumes after the last row of a full page', async () => {
      const first = createFakeSupabaseClient();
      first.rpc.mockResolvedValue({
        data: Array.from({ length: FARM_REDEMPTIONS_PAGE_SIZE + 1 }, (_, i) => redemptionRow(i + 1)),
        error: null,
      });
      const page = await createTokenService(first.client).listFarmRedemptions({ waiting: true });
      expect(first.rpc).toHaveBeenCalledWith('farm_redemptions', {
        p_waiting: true, p_limit: FARM_REDEMPTIONS_PAGE_SIZE + 1, p_before_created_at: undefined, p_before_id: undefined,
      });
      expect(page.redemptions).toHaveLength(FARM_REDEMPTIONS_PAGE_SIZE);
      expect(page.redemptions[0]).toEqual({
        exchangeId: redemptionRow(1).exchange_id, memberName: 'Morgan Member', productName: 'Herb Bundle', quantity: 1,
        createdAt: redemptionRow(1).created_at, handedOverAt: null,
      });

      const second = createFakeSupabaseClient();
      second.rpc.mockResolvedValue({ data: [redemptionRow(99, { handed_over_at: '2026-12-09T12:00:00Z' })], error: null });
      const next = await createTokenService(second.client).listFarmRedemptions({ waiting: false, before: page.nextBefore! });
      const last = redemptionRow(FARM_REDEMPTIONS_PAGE_SIZE);
      expect(second.rpc).toHaveBeenCalledWith('farm_redemptions', {
        p_waiting: false, p_limit: FARM_REDEMPTIONS_PAGE_SIZE + 1, p_before_created_at: last.created_at, p_before_id: last.exchange_id,
      });
      expect(next).toEqual({ redemptions: [expect.objectContaining({ handedOverAt: '2026-12-09T12:00:00Z' })], nextBefore: null });
    });

    it('refuses a cursor it didn\'t make before calling Supabase', async () => {
      const fake = createFakeSupabaseClient();
      await expect(createTokenService(fake.client).listFarmRedemptions({ waiting: true, before: 'nope' })).rejects.toMatchObject({
        code: 'VALIDATION_FAILED', fieldErrors: { before: expect.any(String) },
      });
      expect(fake.rpc).not.toHaveBeenCalled();
    });
  });

  describe('markRedemptionHandedOver', () => {
    it('marks it and gives when', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: '2026-12-08T15:00:00Z', error: null });
      await expect(createTokenService(fake.client).markRedemptionHandedOver('ex-1')).resolves.toBe('2026-12-08T15:00:00Z');
      expect(fake.rpc).toHaveBeenCalledWith('mark_redemption_handed_over', { p_exchange_id: 'ex-1' });
    });

    it('refuses another farm\'s redemption', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Not your redemption' } });
      await expect(createTokenService(fake.client).markRedemptionHandedOver('ex-1')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    });
  });
});
