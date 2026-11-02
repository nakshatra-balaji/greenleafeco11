import { renderHook } from '@testing-library/react-native';

import { useReturnToOpenedRoute } from '@/hooks/use-opened-route';

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

jest.mock('expo-linking', () => ({
  getLinkingURL: () => 'http://localhost:8081/',
}));

it('restores role selection after loading a saved session on web', async () => {
  const { rerender } = await renderHook(
    ({ loading }: { loading: boolean }) => useReturnToOpenedRoute(loading),
    { initialProps: { loading: true } }
  );
  expect(mockReplace).not.toHaveBeenCalled();

  await rerender({ loading: false });
  expect(mockReplace).toHaveBeenCalledWith('/');

  await rerender({ loading: true });
  await rerender({ loading: false });
  expect(mockReplace).toHaveBeenCalledTimes(1);
});
