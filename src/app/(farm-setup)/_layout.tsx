import { Stack } from 'expo-router';

import { useRouteAccess } from '@/hooks/use-route-access';

export default function FarmSetupLayout() {
  const access = useRouteAccess();

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={access.farmWelcome}>
        <Stack.Screen name="welcome" />
      </Stack.Protected>
      <Stack.Protected guard={access.farmContact}>
        <Stack.Screen name="contact" />
        <Stack.Screen name="location" />
        <Stack.Screen name="products" />
        <Stack.Screen name="profile" />
      </Stack.Protected>
    </Stack>
  );
}
