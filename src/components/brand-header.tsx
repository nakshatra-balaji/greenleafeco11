import { StyleSheet, View } from 'react-native';

import { SproutIcon } from '@/components/icons';
import { ThemedText } from '@/components/themed-text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function BrandHeader() {
  const theme = useTheme();

  return (
    <View style={styles.header}>
      <View
        accessibilityLabel="Wundergrow"
        style={[styles.logo, { borderColor: theme.borderSubtle, backgroundColor: theme.white }]}
      >
        <SproutIcon />
      </View>
      <ThemedText style={[styles.title, { color: theme.gray1 }]}>Wundergrow</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.iconGap,
    paddingVertical: Spacing.two,
    paddingRight: Spacing.two,
  },
  logo: {
    width: Sizes.logo,
    height: Sizes.logo,
    borderWidth: 1,
    borderRadius: Radii.logo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flexShrink: 1,
    ...Typography.heading6,
  },
});
