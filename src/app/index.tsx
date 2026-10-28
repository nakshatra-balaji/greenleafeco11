import { Redirect } from 'expo-router';
import { Button } from 'react-native';

import HomeScreen from '@/components/home-screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useAdminSetup } from '@/hooks/use-admin-setup';

export default function EntryScreen() {
  const { status, retry } = useAdminSetup();
  if (status === 'available') return <Redirect href="./create-admin" />;
  if (status === 'loading' || status === 'error') {
    // TODO(design): first-run availability and error states.
    return (
      <ThemedView style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ThemedText accessibilityRole={status === 'error' ? 'alert' : undefined}>
          {status === 'loading' ? 'Loading…' : 'Unable to check account setup. Please try again.'}
        </ThemedText>
        {status === 'error' && <Button title="Try again" onPress={retry} />}
      </ThemedView>
    );
  }
  // Temporary landing until the public Landing/Login screens are implemented.
  return <HomeScreen />;
}
