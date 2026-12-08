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
  warning: '#E2B93B', // ui-spec §2: clarification and action-needed states
  warningTint: '#FFF7E7', // Farmer clarification and expired-badge surfaces.
  warningBorder: '#F4D297',
  warningText: '#CA7816', // Supplied expired-badge reference
  danger: '#EB5757',
  info: '#2F80ED', // ui-spec §2 color.info: the "Resubmitted" chip outline and icon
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
  // Role homes (Figma community-home, reviewer-home, admin-home). TODO(design):
  // canvas, mist, and forest aren't in the ui-spec palette yet.
  canvas: '#FAF9F4',
  mist: '#EAF3E5',
  forest: '#0F2318',
  navShadow: 'rgba(15, 35, 24, 0.1)',
  // Reviewer workspace (Figma reviewer frames, 2026-12-07).
  reviewerCanvas: '#F2F6EF',
  reviewerForest: '#18230F',
  reviewerPrimary: '#3E780F',
  reviewerAccent: '#B8F548',
  reviewerBorder: '#97B67E',
  reviewerMuted: '#51564E',
  reviewerDisabled: '#A4ACA0',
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
    warning: palette.warning,
    warningTint: palette.warningTint,
    warningBorder: palette.warningBorder,
    warningText: palette.warningText,
    danger: palette.danger,
    info: palette.info,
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
    canvas: palette.canvas,
    mist: palette.mist,
    forest: palette.forest,
    navShadow: palette.navShadow,
    reviewerCanvas: palette.reviewerCanvas,
    reviewerForest: palette.reviewerForest,
    reviewerPrimary: palette.reviewerPrimary,
    reviewerAccent: palette.reviewerAccent,
    reviewerBorder: palette.reviewerBorder,
    reviewerMuted: palette.reviewerMuted,
    reviewerDisabled: palette.reviewerDisabled,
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
    warning: palette.warning,
    warningTint: palette.warningTint,
    warningBorder: palette.warningBorder,
    warningText: palette.warningText,
    danger: palette.danger,
    info: palette.info,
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
    canvas: palette.canvas,
    mist: palette.mist,
    forest: palette.forest,
    navShadow: palette.navShadow,
    reviewerCanvas: palette.reviewerCanvas,
    reviewerForest: palette.reviewerForest,
    reviewerPrimary: palette.reviewerPrimary,
    reviewerAccent: palette.reviewerAccent,
    reviewerBorder: palette.reviewerBorder,
    reviewerMuted: palette.reviewerMuted,
    reviewerDisabled: palette.reviewerDisabled,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'Manrope',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'IBM Plex Mono',
    reviewer: 'Figtree_400Regular',
  },
  default: {
    sans: 'Manrope',
    serif: 'serif',
    rounded: 'normal',
    mono: 'IBM Plex Mono',
    reviewer: 'Figtree_400Regular',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
    reviewer: 'var(--font-reviewer)',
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
  // TODO(design): role-home radii are provisional; the community home is fully rounded.
  homeStaff: 12,
  homeCommunity: 24,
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
  homeHeader: 120,
  homeIcon: 24,
  homeRow: 64,
  homeQueueRow: 76,
  homeNav: 64,
  homeButton: 56,
  homeDivider: 40,
  homeChevron: 20,
  homeSmallChevron: 16,
  homeStatusIcon: 20,
  // Reviewer queue (Figma reviewer-home).
  queueChipIcon: 16,
  filterChipIcon: 12,
  queueEmblem: 80,
  queueEmblemIcon: 48,
  sheetHandleWidth: 36,
  sheetHandleHeight: 4,
  radioOuter: 20,
  radioInner: 10,
  // Review Submission and the decision screens (Figma evidence-review-*).
  reviewTitleIcon: 36,
  reviewBackIcon: 16,
  reviewFileIcon: 20,
  reviewContextLabel: 80,
  reviewNotesHeight: 140,
  reviewOutlineBorder: 2,
  // Farm discovery (Figma community-farms*).
  searchField: 52,
  discoveryPillHeight: 48,
  discoveryPillWidth: 112,
  statPillHeight: 40,
  medalWidth: 40,
  medalHeight: 46,
  medalRibbonWidth: 23.4,
  medalRibbonHeight: 20.4,
  medalMedallion: 33.2,
  medalInset: 27.9,
  medalSymbol: 15,
  medalSeal: 9,
  medalCheck: 5.3,
  mapPin: 48,
  mapHeight: 576,
  mapRoad: 8,
  skeletonName: 192,
  skeletonNameHeight: 24,
  skeletonLocation: 128,
  skeletonLocationHeight: 16,
  skeletonMedals: 232,
  skeletonMedalsHeight: 48,
  skeletonStat: 112,
  skeletonStatHeight: 32,
  hairline: 1,
} as const;

// Role-home layout from the Figma frames (provisional, like MobileLayout).
export const HomeLayout = {
  headerPaddingX: Spacing.three,
  headerPaddingY: 12,
  contentPaddingY: 30,
  sectionGap: 30,
  cardPadding: 12,
  rowPadding: Spacing.three,
  tilePaddingX: 14,
  tilePaddingY: 12,
  itemGap: Spacing.two,
  navPadding: Spacing.two,
  navInset: Spacing.three,
  ledgerGap: 25,
  rowGap: 10,
  entryGap: 6,
  navShadowOffsetY: 6,
  navShadowRadius: 20,
  ledgerEntryGap: Spacing.half,
  textGap: Spacing.one,
  // Reviewer queue (Figma reviewer-home): cards, chips, and their sheets.
  queueGap: 12,
  queueCardPadding: Spacing.three,
  queueCardGap: Spacing.two,
  chipPaddingX: 12,
  chipPaddingY: Spacing.two,
  emptyPadding: Spacing.four,
  emptyGap: Spacing.three,
  sheetPadding: Spacing.four,
  // Review Submission and the decision screens (Figma evidence-review-*).
  reviewGap: 20,
  reviewPaddingBottom: 48,
  reviewBoxPadding: 12,
  reviewFieldGap: 6,
  reviewBackGap: 6,
  reviewActionGap: 10,
  // Farm discovery (Figma community-farms*).
  discoveryGap: Spacing.three,
  discoveryCardPadding: Spacing.three,
  statPillPaddingX: 12,
  statPillGap: 3,
  mapInset: Spacing.three,
  mapLabelPaddingX: Spacing.two,
  mapLabelPaddingY: Spacing.one,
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
  // Role homes use Manrope for body text (Figma "Green Leaf/Mobile" styles).
  heading1: {
    fontFamily: Fonts.sans,
    fontSize: 56,
    lineHeight: 61.6,
    fontWeight: '700',
  },
  homeTitle: {
    fontFamily: Fonts.sans,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '700',
  },
  homeBody: {
    fontFamily: Fonts.sans,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '400',
  },
  homeButton: {
    fontFamily: Fonts.sans,
    fontSize: 16,
    lineHeight: 22.5,
    fontWeight: '700',
  },
  homeSmall: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
  },
  homeSmallBold: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
  },
  homeCaption: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '400',
  },
  monoCaption: {
    fontFamily: Fonts.mono,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '400',
  },
} as const satisfies Record<string, TextStyle>;

/** Typography used only by the signed-in reviewer workspace. */
export const ReviewerTypography = {
  pageTitle: { fontFamily: 'Figtree_700Bold', fontSize: 36, lineHeight: 42, fontWeight: '700' },
  detailTitle: { fontFamily: 'Figtree_700Bold', fontSize: 28, lineHeight: 33, fontWeight: '700' },
  sectionTitle: { fontFamily: 'Figtree_700Bold', fontSize: 28, lineHeight: 33, fontWeight: '700' },
  cardTitle: { fontFamily: 'Figtree_600SemiBold', fontSize: 22, lineHeight: 26, fontWeight: '600' },
  body: { fontFamily: Fonts.reviewer, fontSize: 18, lineHeight: 22, fontWeight: '400' },
  small: { fontFamily: Fonts.reviewer, fontSize: 14, lineHeight: 20, fontWeight: '400' },
  smallSemibold: { fontFamily: 'Figtree_600SemiBold', fontSize: 14, lineHeight: 20, fontWeight: '600' },
  caption: { fontFamily: 'Figtree_300Light', fontSize: 12, lineHeight: 16, fontWeight: '300' },
  button: { fontFamily: 'Figtree_600SemiBold', fontSize: 14, lineHeight: 20, fontWeight: '600' },
} as const satisfies Record<string, TextStyle>;

export const MaxContentWidth = MobileLayout.contentWidth;
