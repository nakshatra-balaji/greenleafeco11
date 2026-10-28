import { useId, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { MailIcon, UserKeyIcon } from '@/components/icons';
import { ThemedText } from '@/components/themed-text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type FieldIcon = 'mail' | 'user-key';

type TextFieldProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  icon: FieldIcon;
  error?: boolean;
  secureTextEntry?: boolean;
  showPasswordToggle?: boolean;
  autoComplete?: TextInputProps['autoComplete'];
  keyboardType?: TextInputProps['keyboardType'];
  textContentType?: TextInputProps['textContentType'];
  editable?: boolean;
};

export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  icon,
  error = false,
  secureTextEntry = false,
  showPasswordToggle = false,
  autoComplete,
  keyboardType,
  textContentType,
  editable = true,
}: TextFieldProps) {
  const theme = useTheme();
  const inputId = useId();
  const [focused, setFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const hidePassword = secureTextEntry && !passwordVisible;
  const active = focused || value.length > 0;
  const borderColor = error ? theme.danger : active ? theme.primary : theme.gray4;

  return (
    <View style={styles.field}>
      <ThemedText nativeID={`${inputId}-label`} style={[styles.label, { color: theme.gray2 }]}>
        {label}
      </ThemedText>
      <View
        style={[
          styles.inputRow,
          {
            backgroundColor: theme.inputBackground,
            borderColor,
          },
        ]}
      >
        <View
          style={styles.icon}
          accessible={false}
          importantForAccessibility="no"
          accessibilityElementsHidden
        >
          {icon === 'mail' ? <MailIcon /> : <UserKeyIcon />}
        </View>
        <TextInput
          nativeID={inputId}
          accessibilityLabel={label}
          accessibilityState={{ disabled: !editable }}
          autoCapitalize="none"
          autoComplete={autoComplete}
          autoCorrect={false}
          editable={editable}
          keyboardType={keyboardType}
          onBlur={() => setFocused(false)}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          placeholder={placeholder}
          placeholderTextColor={theme.gray3}
          secureTextEntry={hidePassword}
          style={[styles.input, { color: theme.gray1 }]}
          textContentType={textContentType}
          value={value}
        />
        {showPasswordToggle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidePassword ? 'Show password' : 'Hide password'}
            hitSlop={Spacing.two}
            onPress={() => setPasswordVisible((visible) => !visible)}
          >
            <ThemedText style={[styles.toggle, { color: theme.primary }]}>SHOW</ThemedText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    width: '100%',
    gap: Spacing.fieldGap,
  },
  label: {
    ...Typography.bodySmallBold,
  },
  inputRow: {
    width: '100%',
    height: Sizes.inputHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.iconGap,
    paddingHorizontal: Spacing.inputPadding,
    borderWidth: 1,
    borderRadius: Radii.control,
  },
  icon: {
    width: Sizes.fieldIcon,
    height: Sizes.fieldIcon,
  },
  input: {
    ...Typography.bodySmall,
    flex: 1,
    padding: 0,
    margin: 0,
  },
  toggle: {
    ...Typography.bodySmallBold,
  },
});
