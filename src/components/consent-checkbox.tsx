import { Pressable, StyleSheet, View } from 'react-native';

import { CheckboxCheckIcon } from '@/components/icons';
import { ThemedText } from '@/components/themed-text';
import { CONSENT } from '@/constants/consent';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { SelfRegistrationRole } from '@/services/auth-service';

type ConsentCheckboxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  onOpenDisclosures: () => void;
  /** Which role's consent wording to show (consent-disclosures.md). */
  role: SelfRegistrationRole;
  disabled?: boolean;
};

export function ConsentCheckbox({
  checked,
  onChange,
  onOpenDisclosures,
  role,
  disabled = false,
}: ConsentCheckboxProps) {
  const theme = useTheme();
  const consent = CONSENT[role];

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={consent.checkbox}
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
        <ThemedText style={[styles.label, { color: theme.gray1 }]}>{consent.checkbox}</ThemedText>
      </Pressable>
      <Pressable accessibilityRole="link" onPress={onOpenDisclosures}>
        <ThemedText style={[styles.link, { color: theme.primary }]}>
          {consent.title} →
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
