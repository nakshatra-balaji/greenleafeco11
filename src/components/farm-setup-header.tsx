import { Image, StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';

export function FarmSetupHeader({ action }: { action?: ReactNode } = {}) {
  return (
    <View style={styles.header}>
      <Image
        accessibilityLabel="Wundergrow"
        accessibilityRole="image"
        source={require('../../assets/images/wundergrow-wordmark.png')}
        style={styles.wordmark}
        resizeMode="contain"
        accessible
      />
      {action}
    </View>
  );
}

export function FarmBrandLeaf({ large = false }: { large?: boolean }) {
  return (
    <Image
      accessible
      accessibilityRole="image"
      accessibilityLabel="Wundergrow"
      source={require('../../assets/images/wundergrow-leaf.png')}
      style={large ? styles.largeLeaf : styles.leaf}
      resizeMode="contain"
    />
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 44,
  },
  wordmark: { width: 118, height: 40 },
  leaf: { width: 109, height: 120 },
  largeLeaf: { width: 145, height: 160 },
});
