import { Stack } from 'expo-router';

import { useRouteAccess } from '@/hooks/use-route-access';

export default function AppLayout() {
  const access = useRouteAccess();

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={access.communityWelcome}>
        <Stack.Screen name="community-welcome" />
      </Stack.Protected>
      <Stack.Protected guard={access.app}>
        <Stack.Screen name="home" />
      </Stack.Protected>
      <Stack.Protected guard={access.admin}>
        <Stack.Screen name="(admin)" />
      </Stack.Protected>
    </Stack>
  );
}
