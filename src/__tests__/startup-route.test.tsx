import { renderHook } from '@testing-library/react-native';

import { useReturnToOpenedRoute } from '@/hooks/use-opened-route';

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

jest.mock('expo-linking', () => ({
  getLinkingURL: () => 'http://localhost:8081/',
}));

it('leaves a plain launch to the routing rules, which open the right home', async () => {
  const { rerender } = await renderHook(
    ({ loading }: { loading: boolean }) => useReturnToOpenedRoute(loading),
    { initialProps: { loading: true } }
  );

  await rerender({ loading: false });

  expect(mockReplace).not.toHaveBeenCalled();
});
