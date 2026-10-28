import { useId, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import {
  AlertTriangleSmallIcon,
  CheckCircleIcon,
  MailErrorIcon,
  MailFormIcon,
  MailIcon,
  MailSuccessIcon,
  UserIcon,
  UserKeyErrorIcon,
  UserKeyFormIcon,
  UserKeyIcon,
} from '@/components/icons';
import { ThemedText } from '@/components/themed-text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type FieldIcon = 'mail' | 'user-key' | 'user';

/**
 * Validated (form) fields use the register screens' look: 20px icons, a check
 * on valid non-password fields, and a red label, border, and message on error.
 * Fields without `validation` keep the login look.
 */
export type FieldValidation = {
  status: 'none' | 'success' | 'error';
  message?: string;
};

type TextFieldProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  onBlur?: () => void;
  placeholder: string;
  icon: FieldIcon;
  error?: boolean;
  validation?: FieldValidation;
  secureTextEntry?: boolean;
  showPasswordToggle?: boolean;
  autoComplete?: TextInputProps['autoComplete'];
  keyboardType?: TextInputProps['keyboardType'];
  textContentType?: TextInputProps['textContentType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  editable?: boolean;
};

function renderIcon(icon: FieldIcon, validation: FieldValidation | undefined): ReactNode {
  if (!validation) {
    return icon === 'mail' ? <MailIcon /> : <UserKeyIcon />;
  }

  const isError = validation.status === 'error';

  switch (icon) {
    case 'mail':
      if (isError) {
        return <MailErrorIcon />;
      }
      return validation.status === 'success' ? <MailSuccessIcon /> : <MailFormIcon />;
    case 'user-key':
      return isError ? <UserKeyErrorIcon /> : <UserKeyFormIcon />;
    case 'user':
      // TODO(design): no error or success variant of the user icon in the prototype.
      return <UserIcon />;
  }
}

export function TextField({
  label,
  value,
  onChangeText,
  onBlur,
  placeholder,
  icon,
  error = false,
  validation,
  secureTextEntry = false,
  showPasswordToggle = false,
  autoComplete,
  keyboardType,
  textContentType,
  autoCapitalize = 'none',
  editable = true,
}: TextFieldProps) {
  const theme = useTheme();
  const inputId = useId();
  const [focused, setFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const hidePassword = secureTextEntry && !passwordVisible;
  const isError = error || validation?.status === 'error';
  const isSuccess = validation?.status === 'success';
  const errorMessage = validation?.status === 'error' ? validation.message : undefined;

  let borderColor: string;
  let backgroundColor: string;

  if (validation) {
    borderColor = isError ? theme.danger : isSuccess || focused ? theme.primary : theme.gray4;
    backgroundColor = isError
      ? theme.dangerTint
      : isSuccess
        ? theme.successTint
        : theme.formInputBackground;
  } else {
    const active = focused || value.length > 0;
    borderColor = isError ? theme.danger : active ? theme.primary : theme.gray4;
    backgroundColor = theme.inputBackground;
  }

  const labelColor = validation ? (isError ? theme.danger : theme.gray1) : theme.gray2;

  return (
    <View style={styles.field}>
      <ThemedText nativeID={`${inputId}-label`} style={[styles.label, { color: labelColor }]}>
        {label}
      </ThemedText>
      <View
        style={[
          styles.inputRow,
          validation ? styles.formInputRow : styles.loginInputRow,
          { backgroundColor, borderColor },
        ]}
      >
        <View
          style={validation ? undefined : styles.icon}
          accessible={false}
          importantForAccessibility="no"
          accessibilityElementsHidden
        >
          {renderIcon(icon, validation)}
        </View>
        <TextInput
          nativeID={inputId}
          accessibilityLabel={label}
          accessibilityHint={errorMessage}
          accessibilityState={{ disabled: !editable }}
          aria-invalid={isError}
          autoCapitalize={autoCapitalize}
          autoComplete={autoComplete}
          autoCorrect={false}
          editable={editable}
          keyboardType={keyboardType}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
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
            <ThemedText style={[styles.toggle, { color: theme.primary }]}>
              {validation ? 'Show' : 'SHOW'}
            </ThemedText>
          </Pressable>
        ) : isSuccess ? (
          <View accessible={false} importantForAccessibility="no" accessibilityElementsHidden>
            <CheckCircleIcon />
          </View>
        ) : null}
      </View>
      {errorMessage ? (
        <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.message}>
          <View accessible={false} importantForAccessibility="no" accessibilityElementsHidden>
            <AlertTriangleSmallIcon />
          </View>
          <ThemedText style={[styles.messageText, { color: theme.danger }]}>
            {errorMessage}
          </ThemedText>
        </View>
      ) : null}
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
    paddingHorizontal: Spacing.inputPadding,
    borderWidth: 1,
  },
  loginInputRow: {
    gap: Spacing.iconGap,
    borderRadius: Radii.control,
  },
  formInputRow: {
    gap: Spacing.inputPadding,
    borderRadius: Radii.field,
  },
  icon: {
    width: Sizes.fieldIcon,
    height: Sizes.fieldIcon,
  },
  input: {
    ...Typography.bodySmall,
    flex: 1,
    minWidth: 0,
    padding: 0,
    margin: 0,
  },
  toggle: {
    ...Typography.bodySmallBold,
  },
  message: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  messageText: {
    ...Typography.bodySmallBold,
    flex: 1,
  },
});
