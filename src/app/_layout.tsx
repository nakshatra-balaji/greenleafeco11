import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';

import { AuthProvider } from '@/hooks/use-auth';
import { useReturnToOpenedRoute } from '@/hooks/use-opened-route';
import { useRouteAccess } from '@/hooks/use-route-access';

function RootNavigator() {
  const access = useRouteAccess();
  // The loading screen would otherwise lose the address the app was opened with.
  useReturnToOpenedRoute(access.loading);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={access.loading}>
        <Stack.Screen name="loading" />
      </Stack.Protected>
      <Stack.Protected guard={access.farmSetupGroup}>
        <Stack.Screen name="(farm-setup)" />
      </Stack.Protected>
      <Stack.Protected guard={access.appGroup}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={access.publicGroup}>
        <Stack.Screen name="(public)" />
      </Stack.Protected>
      {/* Badge verification is public: reachable signed in or out (ui-spec). */}
      <Stack.Protected guard={!access.loading}>
        <Stack.Screen name="verify-badge" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </ThemeProvider>
  );
}
