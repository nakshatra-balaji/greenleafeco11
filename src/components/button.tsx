import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ButtonProps = {
  rounded?: boolean;
  label: string;
  disabled?: boolean;
  /** Full width by default; `false` sizes to the label, like the setup steps' Next Step. */
  fullWidth?: boolean;
} & Pick<PressableProps, 'onPress' | 'accessibilityLabel'>;

export function Button({
  rounded = false,
  label,
  disabled = false,
  fullWidth = true,
  onPress,
  accessibilityLabel,
}: ButtonProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        !fullWidth && styles.compact,
        rounded && { borderRadius: 100, minHeight: 56 },
        { backgroundColor: disabled ? theme.gray5 : theme.primary },
      ]}
    >
      <ThemedText
        style={[
          styles.label,
          rounded && Typography.homeButton,
          { color: disabled ? theme.gray3 : theme.white },
        ]}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: '100%',
    minHeight: Sizes.buttonHeight,
    borderRadius: Radii.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
  },
  compact: {
    width: 'auto',
    paddingHorizontal: Spacing.four,
    borderRadius: Radii.callout,
  },
  label: {
    ...Typography.bodyNormalBold,
    textAlign: 'center',
    flexShrink: 1,
  },
});
