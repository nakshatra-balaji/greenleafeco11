import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { Session } from '@supabase/supabase-js';

import { useAdminSetup } from '@/hooks/use-admin-setup';
import { adminExists, onAuthChange, type AuthChangeCallback } from '@/services/auth-service';

jest.mock('@/services/auth-service', () => ({ adminExists: jest.fn(), onAuthChange: jest.fn() }));
let authChanged: AuthChangeCallback;
const unsubscribe = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(adminExists).mockReset();
  jest.mocked(onAuthChange).mockImplementation((callback) => {
    authChanged = callback;
    return { id: 'test', callback, unsubscribe };
  });
});

it.each([true, false])('checks first-run availability after the initial absent session (admin exists: %s)', async (exists) => {
  jest.mocked(adminExists).mockResolvedValue(exists);
  const { result, unmount } = await renderHook(useAdminSetup);
  expect(result.current.status).toBe('loading');
  await act(async () => authChanged('INITIAL_SESSION', null));
  await waitFor(() => expect(result.current.status).toBe(exists ? 'closed' : 'available'));
  await unmount();
  expect(unsubscribe).toHaveBeenCalledTimes(1);
});

it('ignores an obsolete availability response after sign-in', async () => {
  let finish!: (value: boolean) => void;
  jest.mocked(adminExists).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  const { result } = await renderHook(useAdminSetup);
  await act(async () => authChanged('INITIAL_SESSION', null));
  await act(async () => authChanged('SIGNED_IN', {} as Session));
  await act(async () => finish(false));
  expect(result.current.status).toBe('signed-in');
});

it('fails closed on errors and retries by restoring the auth subscription', async () => {
  jest.mocked(adminExists).mockRejectedValueOnce(new Error('network'));
  const { result } = await renderHook(useAdminSetup);
  await act(async () => authChanged('INITIAL_SESSION', null));
  expect(result.current.status).toBe('error');
  await act(async () => result.current.retry());
  jest.mocked(adminExists).mockResolvedValue(false);
  await act(async () => authChanged('INITIAL_SESSION', null));
  expect(result.current.status).toBe('available');
});
