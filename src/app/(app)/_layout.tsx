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
        {/* Every role reaches it from their account screen (api.md §3.2). */}
        <Stack.Screen name="delete-account" />
      </Stack.Protected>
      <Stack.Protected guard={access.farm}>
        <Stack.Screen name="(farm)" />
      </Stack.Protected>
      <Stack.Protected guard={access.community}>
        <Stack.Screen name="(community)" />
      </Stack.Protected>
      <Stack.Protected guard={access.reviewer}>
        <Stack.Screen name="(reviewer)" />
      </Stack.Protected>
      <Stack.Protected guard={access.admin}>
        {/* Admin screens open as modals over Home (ui-spec §3.7). */}
        <Stack.Screen name="(admin)" options={{ presentation: 'transparentModal', animation: 'fade' }} />
      </Stack.Protected>
    </Stack>
  );
}
