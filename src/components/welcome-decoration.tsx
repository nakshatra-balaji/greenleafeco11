import { StyleSheet, View } from 'react-native';

import {
  FarmWelcomeDotIcon,
  FarmWelcomeLeafIcon,
  WelcomeDotIcon,
  WelcomeLeafIcon,
} from '@/components/icons';
import { Spacing } from '@/constants/theme';

type WelcomeDecorationProps = {
  /** The farm and community welcome frames use slightly different leaf and dot icons. */
  variant: 'community' | 'farm';
};

/** Row of small leaves and dots under the welcome message. Decorative only. */
export function WelcomeDecoration({ variant }: WelcomeDecorationProps) {
  const Leaf = variant === 'farm' ? FarmWelcomeLeafIcon : WelcomeLeafIcon;
  const Dot = variant === 'farm' ? FarmWelcomeDotIcon : WelcomeDotIcon;

  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={styles.row}
    >
      <Leaf />
      <Dot />
      <Leaf />
      <Dot />
      <Leaf />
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
