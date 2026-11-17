import { createTokenService, TOKEN_HISTORY_PAGE_SIZE } from '@/services/token-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

// Admin and volunteering plan entry 6.1: a member's tokens, per farm.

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
});
