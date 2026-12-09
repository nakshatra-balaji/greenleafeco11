import { renderHook } from '@testing-library/react-native';

import { getOpenedUrl, openedRoute, useReturnToOpenedRoute } from '@/hooks/use-opened-route';

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

// The app "was opened" with an invitation link.
jest.mock('expo-linking', () => ({
  getLinkingURL: () => 'http://localhost:8081/accept-invite#access_token=abc&type=invite',
}));

describe('openedRoute', () => {
  it.each([
    ['http://localhost:8081/accept-invite#access_token=abc', '/accept-invite'],
    ['http://localhost:8081/register?role=farm', '/register?role=farm'],
    ['exp://192.168.1.24:8081/--/login', '/login'],
    ['wundergrow://accept-invite#access_token=abc', '/accept-invite'],
  ])('reads %s as %s', (url, route) => {
    expect(openedRoute(url)).toBe(route);
  });

  it.each([null, 'http://localhost:8081/', 'http://localhost:8081/loading'])(
    'has nothing to return to for %s',
    (url) => {
      expect(openedRoute(url)).toBeNull();
    }
  );
});

describe('useReturnToOpenedRoute', () => {
  it('returns to the opened address once loading ends, only once, and keeps the full link', async () => {
    const { rerender } = await renderHook(({ loading }: { loading: boolean }) => useReturnToOpenedRoute(loading), {
      initialProps: { loading: true },
    });
    expect(mockReplace).not.toHaveBeenCalled();

    await rerender({ loading: false });
    expect(mockReplace).toHaveBeenCalledWith('/accept-invite');

    await rerender({ loading: true });
    await rerender({ loading: false });
    expect(mockReplace).toHaveBeenCalledTimes(1);

    expect(getOpenedUrl()).toBe('http://localhost:8081/accept-invite#access_token=abc&type=invite');
  });
});
