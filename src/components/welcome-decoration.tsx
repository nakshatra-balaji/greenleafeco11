import { StyleSheet, View } from 'react-native';

import { WelcomeDotIcon, WelcomeLeafIcon } from '@/components/icons';
import { Spacing } from '@/constants/theme';

/** Row of small leaves and dots under the welcome message. Decorative only. */
export function WelcomeDecoration() {
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={styles.row}
    >
      <WelcomeLeafIcon />
      <WelcomeDotIcon />
      <WelcomeLeafIcon />
      <WelcomeDotIcon />
      <WelcomeLeafIcon />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
});
