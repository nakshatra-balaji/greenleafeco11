/**
 * Design tokens. Color values marked TODO(design) are TBD in ui-spec.md;
 * hex codes come from the Figma prototype until the style guide is confirmed.
 */

import '@/global.css';

import { Platform, type TextStyle } from 'react-native';

const palette = {
  primary: '#62A12F', // TODO(design): ui-spec color.primary is TBD
  accent: '#C4F548', // TODO(design): ui-spec color.accent is TBD; value from the prototype
  white: '#FFFFFF',
  black: '#000000',
  gray1: '#333333',
  gray2: '#4F4F4F',
  gray3: '#828282',
  gray4: '#BDBDBD',
  gray5: '#E0E0E0',
  danger: '#EB5757',
  dangerTint: '#FEF2F2', // TODO(design): error tints are provisional in ui-spec
  inputBackground: '#F9FAFB',
  borderSubtle: '#E0E0E0',
  primaryTint: '#F0F7EB', // TODO(design): tints are provisional in ui-spec
  successTint: '#F0FAF0', // TODO(design): tints are provisional in ui-spec
  formInputBackground: '#F9FAF9',
  success: '#6FD44D', // TODO(design): ui-spec color.success is TBD; value from the prototype
  chipBackground: '#F5F5F5',
  cardBorder: '#E5E7EB',
  // TODO(design): the modal backdrop's dimming isn't specified in ui-spec.
  backdrop: 'rgba(0, 0, 0, 0.4)',
} as const;

export const Colors = {
  light: {
    text: palette.black,
    background: palette.white,
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
    primary: palette.primary,
    accent: palette.accent,
    white: palette.white,
    black: palette.black,
    gray1: palette.gray1,
    gray2: palette.gray2,
    gray3: palette.gray3,
    gray4: palette.gray4,
    gray5: palette.gray5,
    danger: palette.danger,
    dangerTint: palette.dangerTint,
    inputBackground: palette.inputBackground,
    borderSubtle: palette.borderSubtle,
    primaryTint: palette.primaryTint,
    successTint: palette.successTint,
    formInputBackground: palette.formInputBackground,
    success: palette.success,
    chipBackground: palette.chipBackground,
    cardBorder: palette.cardBorder,
    backdrop: palette.backdrop,
  },
  dark: {
    text: palette.white,
    background: palette.black,
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
    primary: palette.primary,
    accent: palette.accent,
    white: palette.white,
    black: palette.black,
    gray1: palette.gray1,
    gray2: palette.gray2,
    gray3: palette.gray3,
    gray4: palette.gray4,
    gray5: palette.gray5,
    danger: palette.danger,
    dangerTint: palette.dangerTint,
    inputBackground: palette.inputBackground,
    borderSubtle: palette.borderSubtle,
    primaryTint: palette.primaryTint,
    successTint: palette.successTint,
    formInputBackground: palette.formInputBackground,
    success: palette.success,
    chipBackground: palette.chipBackground,
    cardBorder: palette.cardBorder,
    backdrop: palette.backdrop,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'Manrope',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'IBM Plex Mono',
  },
  default: {
    sans: 'Manrope',
    serif: 'serif',
    rounded: 'normal',
    mono: 'IBM Plex Mono',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
  fieldGap: 6,
  iconGap: 10,
  inputPadding: 12,
  errorPadding: 14,
  stack: 20,
} as const;

export const Radii = {
  control: 6,
  field: 4,
  logo: 8,
  card: 10,
  logoHero: 14,
  callout: 8,
  pill: 20,
  panel: 16,
  round: 100,
} as const;

// Shared phone layout: fluid on phones, centered and constrained on larger displays.
export const MobileLayout = {
  contentWidth: 480,
  pagePadding: Spacing.four,
  minTouchTarget: 48,
} as const;

export const Sizes = {
  logo: 36,
  logoHero: 52,
  roleIconBox: 40,
  roleIcon: 22,
  roleCardHeight: 150,
  logoIcon: 20,
  fieldIcon: 18,
  checkbox: 20,
  welcomeIllustration: 160,
  welcomeBadge: 44,
  alertIcon: 20,
  inputHeight: 48,
  buttonHeight: 55,
  maxAuthWidth: MobileLayout.contentWidth,
} as const;

export const Typography = {
  heading3: {
    fontFamily: Fonts.sans,
    fontSize: 40,
    lineHeight: 44,
    fontWeight: '700',
  },
  heading4: {
    fontFamily: Fonts.sans,
    fontSize: 32,
    lineHeight: 35.2,
    fontWeight: '700',
  },
  heading5: {
    fontFamily: Fonts.sans,
    fontSize: 24,
    lineHeight: 26.4,
    fontWeight: '700',
  },
  heading6: {
    fontFamily: Fonts.sans,
    fontSize: 20,
    lineHeight: 22,
    fontWeight: '700',
  },
  bodySmall: {
    fontFamily: Fonts.mono,
    fontSize: 14,
    lineHeight: 19.6,
    fontWeight: '400',
  },
  bodySmallBold: {
    fontFamily: Fonts.mono,
    fontSize: 14,
    lineHeight: 19.6,
    fontWeight: '700',
  },
  bodyNormal: {
    fontFamily: Fonts.mono,
    fontSize: 16,
    lineHeight: 22.4,
    fontWeight: '400',
  },
  bodyNormalBold: {
    fontFamily: Fonts.mono,
    fontSize: 16,
    lineHeight: 22.4,
    fontWeight: '700',
  },
} as const satisfies Record<string, TextStyle>;

export const MaxContentWidth = MobileLayout.contentWidth;
