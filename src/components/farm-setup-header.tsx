import { Image, StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';

import { WgDotGrid } from '@/components/wundergrow-icons';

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

/**
 * The sign-in screens' top band (Figma role-selection and login): two dot
 * grids edge to edge with the logo over them. The app's own logo image stays.
 */
export function WundergrowHero({ children }: { children?: ReactNode }) {
  return (
    <View style={styles.hero}>
      <View style={styles.grids} accessible={false} importantForAccessibility="no-hide-descendants">
        <WgDotGrid />
        <WgDotGrid />
      </View>
      {children ? <View style={styles.heroLogo}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { width: '100%', height: 200, alignItems: 'center' },
  grids: { width: '100%', height: 200, flexDirection: 'row', justifyContent: 'center', gap: 16, overflow: 'hidden' },
  // The frames set the logo in a 179px square, 52px from the top.
  heroLogo: { position: 'absolute', top: 52, height: 179, alignItems: 'center', justifyContent: 'center' },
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
