// Design values for the community member screens, from the Figma "new main
// community screens" frames and their "wundergrow" styles (Mid-fi Prototypes).
// FarmColors holds the farm screens' close, earlier values.

import type { TextStyle } from 'react-native';

import { Fonts } from '@/constants/theme';

export const CommunityColors = {
  canvas: '#F2F6EF',
  forest: '#18230F',
  /** Also the line under a page title ("Asheville, NC"); the farm frame's #4F4F4F is near enough. */
  darkGray: '#51564E',
  /** Figma "mist": card borders. */
  mist: '#97B67E',
  /** Figma "light mist": a card that's waiting or full. */
  lightMist: '#F3F7F1',
  leaf: '#3E780F',
  lime: '#B8F548',
  white: '#FFFFFF',
  danger: '#EB5757',
  navShadow: 'rgba(15, 35, 24, 0.1)',
} as const;

// Figma sets every style in Figtree at 1.18 line height. The app keeps Manrope,
// as the farm screens do. TODO(design): Figtree isn't loaded in the app.
const lineHeight = (size: number) => Math.round(size * 1.18 * 10) / 10;
const text = (fontSize: number, fontWeight: TextStyle['fontWeight']): TextStyle => ({
  fontFamily: Fonts.sans,
  fontSize,
  lineHeight: lineHeight(fontSize),
  fontWeight,
});

export const CommunityType = {
  /** H2: page titles and the greeting. */
  title: text(36, '700'),
  /** H3: sections on a detail page, and message cards. */
  heading: text(28, '700'),
  /** Subheadings: home sections, card titles, a date's month. */
  subheading: text(22, '600'),
  body: text(18, '400'),
  caption: text(14, '300'),
  nav: text(14, '400'),
  /** Numbers & Code: badge IDs. */
  code: { fontFamily: Fonts.mono, fontSize: 16, lineHeight: 22.4, fontWeight: '400' },
  /** A date card's day. */
  day: text(36, '700'),
  /** A wallet card's balance. */
  balance: text(64, '700'),
  /** The home's total. */
  total: { fontFamily: Fonts.sans, fontSize: 119, lineHeight: 105, fontWeight: '600' },
  totalLabel: text(24, '300'),
} as const satisfies Record<string, TextStyle>;

export const CommunityLayout = {
  /** Tab pages (Home, Farms, Volunteer, Wallet). */
  pagePaddingX: 20,
  pagePaddingTop: 24,
  pagePaddingBottom: 30,
  pageGap: 25,
  /** Detail pages (a farm, an opportunity, a farm's wallet) sit narrower, with more space between sections. */
  detailPaddingX: 30,
  detailGap: 40,
  sectionGap: 16,
  cardRadius: 24,
  cardPadding: 16,
  cardGap: 12,
  messagePadding: 24,
  listGap: 8,
  textGap: 4,
  dateCard: 170,
  dateGlow: 62,
  balanceGlow: 74,
  totalGlowWidth: 273,
  totalGlowHeight: 248,
  walletCardPaddingX: 24,
  walletCardPaddingY: 20,
  walletCardGap: 18,
  /** Farm cards (Farms): name to seals, and seals to the Volunteers needed pill. */
  farmSealsGap: 32,
  farmPillGap: 26,
  seal: 48,
  sealGap: 2,
  /** Farms search field and Map/List button. */
  searchHeight: 52,
  floatingButtonPadding: 16,
  chevron: 24,
  headerIcon: 44,
  navPadding: 5,
  navGap: 4,
  navItemWidth: 80,
  navItemPaddingY: 12,
  navItemPaddingX: 10,
  navShadowOffsetY: 6,
  navShadowRadius: 20,
  navInset: 16,
  pillPaddingX: 16,
  pillPaddingY: 8,
  smallButtonPaddingX: 20,
  smallButtonPaddingY: 10,
  smallButtonRadius: 20,
  largeButtonHeight: 56,
  backPaddingX: 7,
  backGap: 10,
} as const;
