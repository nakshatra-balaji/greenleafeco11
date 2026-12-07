import { StyleSheet, View } from 'react-native';

import { AlertTriangleIcon } from '@/components/icons';
import { ThemedText } from '@/components/themed-text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ErrorBannerProps = {
  message: string;
};

export function ErrorBanner({ message }: ErrorBannerProps) {
  const theme = useTheme();

  return (
    <View
      accessible
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={[
        styles.banner,
        {
          backgroundColor: theme.dangerTint,
          borderColor: theme.danger,
        },
      ]}
    >
      <View
        accessible={false}
        importantForAccessibility="no"
        accessibilityElementsHidden
        style={styles.icon}
      >
        <AlertTriangleIcon />
      </View>
      <ThemedText style={[styles.message, { color: theme.danger }]}>{message}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.iconGap,
    padding: Spacing.errorPadding,
    borderWidth: 1,
    borderRadius: Radii.control,
  },
  icon: {
    width: Sizes.alertIcon,
    height: Sizes.alertIcon,
  },
  message: {
    ...Typography.bodySmallBold,
    flex: 1,
  },
});
