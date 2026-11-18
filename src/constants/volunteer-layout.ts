import { Spacing } from '@/constants/theme';

/**
 * Sizes from the community volunteer frames (Figma community-volunteer*,
 * GLE-181) that theme.ts has no token for, following ReviewerLayout.
 * TODO(design): fold these into theme.ts once the community spacing scale is
 * settled; the frames' 40px section gap stays HomeShell's 30px for now.
 */
export const VolunteerLayout = {
  cardPadding: Spacing.three,
  cardGap: Spacing.three,
  currentCardPadding: Spacing.four,
  textGap: Spacing.two,
  sectionGap: Spacing.three,
  listGap: Spacing.three,
  /** The status chip, accessibility chip, and Full chip. */
  chipHeight: 40,
  chipPaddingX: 12,
  chipGap: Spacing.two,
  chipIcon: 24,
  todayIcon: 26,
  spotsPillPaddingX: Spacing.three,
  spotsPillPaddingY: Spacing.two,
  fullChipHeight: 48,
  fullChipPaddingX: Spacing.four,
  progressHeight: 4,
  backWidth: 96,
  backHeight: 48,
  detailRowGap: Spacing.three,
  bottomActionPadding: Spacing.four,
  sheetGap: Spacing.four,
  summaryPadding: Spacing.three,
  errorIcon: 26,
  errorCardGap: 12,
  // The loading frame's skeleton bars.
  skeletonHeading: 224,
  skeletonHeadingHeight: 32,
  skeletonTitle: 256,
  skeletonTitleHeight: 24,
  skeletonFarm: 272,
  skeletonFarmHeight: 32,
  skeletonDate: 224,
  skeletonDateHeight: 16,
  skeletonSpots: 152,
  skeletonSpotsHeight: 40,
  skeletonCardMinHeight: 192,
} as const;
