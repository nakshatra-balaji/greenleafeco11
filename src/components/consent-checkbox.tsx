import { Pressable, StyleSheet, View } from 'react-native';

import { CheckboxCheckIcon } from '@/components/icons';
import { ThemedText } from '@/components/themed-text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ConsentCheckboxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  onOpenDisclosures: () => void;
  disabled?: boolean;
};

const CONSENT_LABEL = 'I agree to participate in the Green Leaf pilot data collection program';

export function ConsentCheckbox({
  checked,
  onChange,
  onOpenDisclosures,
  disabled = false,
}: ConsentCheckboxProps) {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={CONSENT_LABEL}
        accessibilityState={{ checked, disabled }}
        aria-checked={checked}
        disabled={disabled}
        onPress={() => onChange(!checked)}
        style={styles.row}
      >
        <View
          style={[
            styles.box,
            checked
              ? { backgroundColor: theme.primary, borderColor: theme.primary }
              : { backgroundColor: theme.white, borderColor: theme.gray4 },
          ]}
        >
          {checked ? <CheckboxCheckIcon /> : null}
        </View>
        <ThemedText style={[styles.label, { color: theme.gray1 }]}>{CONSENT_LABEL}</ThemedText>
      </Pressable>
      <Pressable accessibilityRole="link" onPress={onOpenDisclosures}>
        <ThemedText style={[styles.link, { color: theme.primary }]}>
          Learn what this covers in our Pilot Program Disclosures →
        </ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: Spacing.two,
    paddingTop: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.iconGap,
  },
  box: {
    width: Sizes.checkbox,
    height: Sizes.checkbox,
    borderWidth: 1,
    borderRadius: Radii.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    ...Typography.bodySmall,
    flex: 1,
  },
  link: {
    ...Typography.bodySmallBold,
  },
});
