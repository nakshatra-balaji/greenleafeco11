import { Spacing } from '@/constants/theme';

/**
 * Sizes from the community wallet frames (Figma community-wallet*) that
 * theme.ts has no token for, following VolunteerLayout.
 * TODO(design): fold these into theme.ts once the community spacing scale is
 * settled; the frames' 40px section gap stays HomeShell's 30px for now.
 */
export const WalletLayout = {
  cardHeight: 208,
  cardPadding: Spacing.four,
  cardBorder: 1,
  /** The pressed card's Lime border. */
  pressedBorder: 1.5,
  chevron: 24,
  rowPadding: Spacing.three,
  rowGap: Spacing.three,
  listGap: Spacing.three,
  textGap: Spacing.two,
  pillHeight: 40,
  costPillWidth: 124,
  pillPaddingX: Spacing.three,
  redeemButtonWidth: 112,
  redeemButtonHeight: 48,
  soldOutPaddingX: Spacing.four,
  sheetCostHeight: 52,
  sheetCostWidth: 152,
  sheetIcon: 48,
  noRewardsPadding: Spacing.four,
  // The loading frames' skeleton bars.
  skeletonName: 192,
  skeletonNameHeight: 24,
  skeletonLocation: 128,
  skeletonLocationHeight: 16,
  skeletonBalance: 112,
  skeletonBalanceHeight: 48,
  skeletonDate: 160,
  skeletonDateHeight: 16,
  skeletonItem: 232,
  skeletonDescription: 192,
  skeletonPill: 112,
  skeletonActivityHeight: 48,
  rowMinHeight: 184,
} as const;
