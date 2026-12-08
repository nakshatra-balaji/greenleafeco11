import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radii, Sizes, Spacing, Typography, Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ButtonProps = {
  rounded?: boolean;
  color?: string;
  label: string;
  disabled?: boolean;
  /** Full width by default; `false` sizes to the label, like the setup steps' Next Step. */
  fullWidth?: boolean;
  /** Solid green by default; `outline` is white with a green border and label (ui-spec Buttons). */
  variant?: 'primary' | 'outline';
  /**
   * The wundergrow style guide's main button (lime, mist border, Subheading). Off
   * by default; `small` is the setup steps' Next step (51px, Bold 16).
   */
  wundergrow?: boolean | 'small';
} & Pick<PressableProps, 'onPress' | 'accessibilityLabel'>;

export function Button({
  rounded = false,
  color,
  label,
  disabled = false,
  fullWidth = true,
  variant = 'primary',
  wundergrow = false,
  onPress,
  accessibilityLabel,
}: ButtonProps) {
  const theme = useTheme();
  const primary = color ?? theme.primary;
  const outline = variant === 'outline';
  const labelColor = disabled ? theme.gray3 : outline ? primary : theme.white;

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
        outline
          ? [styles.outline, { backgroundColor: theme.white, borderColor: disabled ? theme.gray4 : primary }]
          : { backgroundColor: disabled ? theme.gray5 : primary },
        wundergrow && [wg.button, wundergrow === 'small' && wg.smallButton, disabled && wg.disabled],
      ]}
    >
      <ThemedText
        style={[
          styles.label,
          rounded && Typography.homeButton,
          { color: labelColor },
          wundergrow && [wg.label, wundergrow === 'small' && wg.smallLabel, disabled && wg.disabledLabel],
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
  outline: {
    borderWidth: 1,
  },
  label: {
    ...Typography.bodyNormalBold,
    textAlign: 'center',
    flexShrink: 1,
  },
});

const wg = StyleSheet.create({
  button: { minHeight: WundergrowLayout.largeControlHeight, borderRadius: WundergrowLayout.controlRadius, borderWidth: 1, borderColor: Wundergrow.mist, backgroundColor: Wundergrow.lime, padding: 16 },
  smallButton: { minHeight: 51, paddingVertical: 12.8, paddingHorizontal: 16 },
  disabled: { backgroundColor: Wundergrow.lightMist },
  label: { ...WundergrowType.subheading, color: Wundergrow.forest },
  smallLabel: WundergrowType.smallButton,
  // As the register frame draws it; light gray on light mist is 2.56:1 (reported).
  disabledLabel: { color: Wundergrow.lightGray },
});
