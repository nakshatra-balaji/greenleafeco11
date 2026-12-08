import { useId, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import {
  AlertTriangleSmallIcon,
  CheckCircleIcon,
  LockFieldIcon,
  MailErrorIcon,
  MailFormIcon,
  MailIcon,
  MailLockedIcon,
  MailSuccessIcon,
  UserIcon,
  UserKeyErrorIcon,
  UserKeyFormIcon,
  UserKeyIcon,
  UserLockedIcon,
} from '@/components/icons';
import { ThemedText } from '@/components/themed-text';
import { Radii, Sizes, Spacing, Typography, Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type FieldIcon = 'mail' | 'user-key' | 'user';

/**
 * Validated (form) fields use the register screens' look: 20px icons, a check
 * on valid non-password fields, and a red label, border, and message on error.
 * Fields without `validation` keep the login look. `locked` fields (prefilled
 * from an invitation) are read-only, muted, and show a lock.
 */
export type FieldValidation = {
  status: 'none' | 'success' | 'error';
  message?: string;
};

type TextFieldProps = {
  rounded?: boolean;
  /**
   * The wundergrow style guide's field (white pill, mist border, no icon). Off by
   * by default; `small` is the setup steps' 48px field with a caption label.
   */
  wundergrow?: boolean | 'small';
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  onBlur?: () => void;
  placeholder: string;
  /** Leading icon; omit for plain fields such as the farm setup steps. */
  icon?: FieldIcon;
  error?: boolean;
  validation?: FieldValidation;
  locked?: boolean;
  helperText?: string;
  secureTextEntry?: boolean;
  showPasswordToggle?: boolean;
  autoComplete?: TextInputProps['autoComplete'];
  keyboardType?: TextInputProps['keyboardType'];
  textContentType?: TextInputProps['textContentType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  editable?: boolean;
};

function renderIcon(
  icon: FieldIcon,
  validation: FieldValidation | undefined,
  locked: boolean,
): ReactNode {
  if (locked) {
    switch (icon) {
      case 'mail':
        return <MailLockedIcon />;
      case 'user':
        return <UserLockedIcon />;
      case 'user-key':
        return <UserKeyFormIcon />;
    }
  }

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
  rounded = false,
  wundergrow = false,
  label,
  value,
  onChangeText,
  onBlur,
  placeholder,
  icon,
  error = false,
  validation,
  locked = false,
  helperText,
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

  if (locked) {
    borderColor = theme.gray4;
    backgroundColor = theme.formInputBackground;
  } else if (validation) {
    borderColor = isError ? theme.danger : isSuccess || focused ? theme.primary : theme.gray4;
    backgroundColor = isError
      ? theme.dangerTint
      : isSuccess
        ? theme.successTint
        : theme.formInputBackground;
  } else {
    const active = rounded ? focused : focused || value.length > 0;
    borderColor = isError ? theme.danger : active ? theme.primary : theme.gray4;
    backgroundColor = rounded ? theme.mist : theme.inputBackground;
  }

  if (rounded && !locked) backgroundColor = theme.mist;
  if (wundergrow) {
    // TODO(design): the guide shows no focused field; leaf marks focus.
    borderColor = isError ? Wundergrow.error : focused ? Wundergrow.leaf : Wundergrow.mist;
    backgroundColor = locked ? Wundergrow.lightMist : Wundergrow.white;
  }

  const formLook = validation !== undefined || locked;
  const labelColor = formLook ? (isError ? theme.danger : theme.gray1) : theme.gray2;
  const canEdit = editable && !locked;

  return (
    <View style={styles.field}>
      <ThemedText nativeID={`${inputId}-label`} style={wundergrow ? (wundergrow === 'small' ? wg.smallLabel : wg.label) : [styles.label, rounded && Typography.homeSmall, { color: rounded ? (isError ? theme.danger : theme.forest) : labelColor }]}>
        {label}
      </ThemedText>
      <View
        style={[
          styles.inputRow,
          locked ? styles.lockedInputRow : validation ? styles.formInputRow : styles.loginInputRow,
          rounded && { borderRadius: 100, minHeight: 56, paddingHorizontal: 16 },
          { backgroundColor, borderColor: rounded && !wundergrow && !isError && !isSuccess && !focused ? theme.borderSubtle : borderColor },
          wundergrow && wg.inputRow,
          wundergrow === 'small' && wg.smallInputRow,
        ]}
      >
        {icon && !wundergrow ? (
          <View
            style={formLook ? undefined : styles.icon}
            accessible={false}
            importantForAccessibility="no"
            accessibilityElementsHidden
          >
            {renderIcon(icon, validation, locked)}
          </View>
        ) : null}
        <TextInput
          nativeID={inputId}
          accessibilityLabel={label}
          accessibilityHint={errorMessage}
          accessibilityState={{ disabled: !canEdit }}
          aria-invalid={isError}
          autoCapitalize={autoCapitalize}
          autoComplete={autoComplete}
          autoCorrect={false}
          editable={canEdit}
          keyboardType={keyboardType}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          placeholder={placeholder}
          placeholderTextColor={wundergrow ? Wundergrow.darkGray : theme.gray3}
          secureTextEntry={hidePassword}
          style={[styles.input, rounded && Typography.homeBody, { color: locked ? theme.gray3 : theme.gray1 }, wundergrow && [wundergrow === 'small' ? wg.smallInput : wg.input, locked && { color: Wundergrow.darkGray }]]}
          textContentType={textContentType}
          value={value}
        />
        {locked ? (
          <View accessible={false} importantForAccessibility="no" accessibilityElementsHidden>
            <LockFieldIcon />
          </View>
        ) : showPasswordToggle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidePassword ? 'Show password' : 'Hide password'}
            style={styles.toggleTarget}
            hitSlop={Spacing.two}
            onPress={() => setPasswordVisible((visible) => !visible)}
          >
            <ThemedText style={wundergrow ? wg.toggle : [styles.toggle, rounded && Typography.homeSmall, { color: theme.primary }]}>
              {hidePassword ? 'Show' : 'Hide'}
            </ThemedText>
          </Pressable>
        ) : isSuccess ? (
          <View accessible={false} importantForAccessibility="no" accessibilityElementsHidden>
            <CheckCircleIcon />
          </View>
        ) : null}
      </View>
      {helperText && !errorMessage ? (
        <ThemedText style={wundergrow ? wg.helper : [styles.helperText, { color: theme.gray3 }]}>{helperText}</ThemedText>
      ) : null}
      {errorMessage ? (
        <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.message}>
          {wundergrow ? null : <View accessible={false} importantForAccessibility="no" accessibilityElementsHidden>
            <AlertTriangleSmallIcon />
          </View>}
          <ThemedText style={wundergrow ? wg.message : [styles.messageText, { color: theme.danger }]}>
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
    minHeight: Sizes.inputHeight,
    paddingVertical: 8,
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
  lockedInputRow: {
    gap: Spacing.inputPadding,
    borderRadius: Radii.control,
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
  toggleTarget: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggle: {
    ...Typography.bodySmallBold,
  },
  helperText: {
    ...Typography.bodySmall,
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

// The wundergrow variant (style guide "Input field" and the farm frames).
const wg = StyleSheet.create({
  label: { ...WundergrowType.small, color: Wundergrow.forest },
  inputRow: { minHeight: WundergrowLayout.largeControlHeight, borderRadius: WundergrowLayout.controlRadius, paddingHorizontal: 16, gap: 10 },
  input: { ...WundergrowType.body, color: Wundergrow.forest },
  smallLabel: { ...WundergrowType.caption, color: Wundergrow.darkGray },
  smallInputRow: { minHeight: WundergrowLayout.inputHeight, paddingHorizontal: 12 },
  smallInput: { ...WundergrowType.small, color: Wundergrow.forest },
  toggle: { ...WundergrowType.small, color: Wundergrow.leaf },
  helper: { ...WundergrowType.caption, color: Wundergrow.darkGray },
  // Error on canvas is 3.18:1 (reported); the frames use it.
  message: { ...WundergrowType.caption, color: Wundergrow.error, flex: 1 },
});
