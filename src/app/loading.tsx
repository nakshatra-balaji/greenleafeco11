import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ErrorBanner } from '@/components/error-banner';
import { RoutePlaceholder } from '@/components/route-placeholder';
import { Sizes, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';

// Shown while the signed-in state loads. If loading fails (for example, the
// server can't be reached), show the error and let the person try again
// (ui-spec §8 fallbacks). TODO(design): the loading and error states aren't designed.
export default function LoadingScreen() {
  const { error, reload } = useAuth();

  if (!error) {
    return <RoutePlaceholder title="Loading…" />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <ErrorBanner message={error.message} />
        <Button label="TRY AGAIN" onPress={() => void reload()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  content: {
    width: '100%',
    maxWidth: Sizes.maxAuthWidth,
    gap: Spacing.three,
  },
});
