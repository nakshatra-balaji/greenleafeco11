import { Stack } from 'expo-router';

import { useRouteAccess } from '@/hooks/use-route-access';

export default function PublicLayout() {
  const access = useRouteAccess();

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={access.roleSelection}>
        <Stack.Screen name="index" />
      </Stack.Protected>
      <Stack.Protected guard={access.publicRoutes}>
        <Stack.Screen name="register" />
        <Stack.Screen name="login" />
        <Stack.Screen name="forgot-password" />
        <Stack.Screen name="disclosures" />
      </Stack.Protected>
      <Stack.Protected guard={access.acceptInvitation}>
        <Stack.Screen name="accept-invite" />
      </Stack.Protected>
      <Stack.Protected guard={access.resetPassword}>
        <Stack.Screen name="reset-password" />
      </Stack.Protected>
      <Stack.Protected guard={access.createAdmin}>
        <Stack.Screen name="create-admin" />
      </Stack.Protected>
    </Stack>
  );
}
