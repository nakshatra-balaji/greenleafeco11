// Shared presentation for the community Volunteer screens (GLE-181, Figma
// community-volunteer*): the bottom bar, Back, the status chip, buttons, the
// error card, and skeleton bars. Nothing here loads data.

import { forwardRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import {
  NavFarmsIcon,
  NavHomeOutlineIcon,
  NavVolunteerSelectedIcon,
  NavWalletIcon,
  VolunteerApprovalIcon,
  VolunteerBackIcon,
  VolunteerCheckIcon,
  VolunteerErrorIcon,
  VolunteerRepeatIcon,
  VolunteerTodayClockIcon,
  VolunteerTodayRingIcon,
} from '@/components/icons';
import type { HomeNavItem } from '@/components/role-home-ui';
import { HomeLayout, Radii, Sizes, Typography } from '@/constants/theme';
import { VolunteerLayout } from '@/constants/volunteer-layout';
import type { CurrentStatus } from '@/hooks/use-volunteer';
import { useTheme } from '@/hooks/use-theme';
import { STATUS_LABELS } from '@/utils/volunteer';

export interface VolunteerNavProps {
  onHome: () => void;
  onFarms: () => void;
  /** Returns to the Volunteer tab from a detail page; the tab itself leaves it out. */
  onVolunteer?: () => void;
  onWallet?: () => void;
}

/** Volunteer is selected on every volunteer screen. */
export function volunteerNav({ onHome, onFarms, onVolunteer, onWallet }: VolunteerNavProps): HomeNavItem[] {
  return [
    { label: 'Home', icon: <NavHomeOutlineIcon />, onPress: onHome },
    { label: 'Farms', icon: <NavFarmsIcon />, onPress: onFarms },
    { label: 'Volunteer', icon: <NavVolunteerSelectedIcon />, selected: true, onPress: onVolunteer },
    { label: 'Wallet', icon: <NavWalletIcon />, onPress: onWallet },
  ];
}

/** The white Back pill (Figma "Back"). */
export function VolunteerBackButton({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.back, { backgroundColor: pressed ? theme.mist : theme.white }]}
    >
      <View style={styles.icon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <VolunteerBackIcon />
      </View>
      <Text style={[Typography.homeSmall, { color: theme.forest }]}>Back</Text>
    </Pressable>
  );
}

/**
 * Signed up and Completed on Mist, Today on Lime; each has its own icon and
 * words, never color alone. TODO(design): the frames have no Awaiting
 * confirmation, Not completed, or Cancelled by the farm chip; they're Mist
 * with words only, since a check would read as done.
 */
export function VolunteerStatusChip({ status }: { status: CurrentStatus }) {
  const theme = useTheme();
  let icon: ReactNode = null;
  if (status === 'today') {
    icon = (
      <View style={styles.todayIcon}>
        <View style={[StyleSheet.absoluteFill, styles.todayRing]}>
          <VolunteerTodayRingIcon />
        </View>
        <VolunteerTodayClockIcon />
      </View>
    );
  } else if (status === 'completed') {
    icon = <View style={styles.icon}><VolunteerApprovalIcon /></View>;
  } else if (status === 'signed_up') {
    icon = <View style={styles.icon}><VolunteerCheckIcon /></View>;
  }
  return (
    <View
      accessible
      accessibilityLabel={`Status: ${STATUS_LABELS[status]}`}
      style={[styles.chip, { backgroundColor: status === 'today' ? theme.accent : theme.mist }]}
    >
      {icon}
      <Text style={[Typography.homeSmall, { color: theme.forest }]}>{STATUS_LABELS[status]}</Text>
    </View>
  );
}

/** A Mist chip with the approval check, as in Accessibility ("Wheelchair accessible"). */
export function VolunteerFeatureChip({ label }: { label: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.chip, { backgroundColor: theme.mist }]}>
      <View style={styles.icon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <VolunteerApprovalIcon />
      </View>
      <Text style={[Typography.homeSmall, { color: theme.forest }]}>{label}</Text>
    </View>
  );
}

export type VolunteerButtonTone = 'lime' | 'mist' | 'danger';

/**
 * A full-width 56px pill. Without `onPress` it's disabled (ui-spec §3.1: gray-5
 * fill, grey label). Lime and danger take Forest text: white on danger fails
 * 4.5:1, Forest on danger is 4.74:1.
 */
export const VolunteerButton = forwardRef<View, {
  label: string;
  tone: VolunteerButtonTone;
  onPress?: () => void;
  /** Read instead of the label, such as the reason a button is disabled. */
  accessibilityLabel?: string;
  bold?: boolean;
  style?: StyleProp<ViewStyle>;
}>(function VolunteerButton({ label, tone, onPress, accessibilityLabel, bold = false, style }, ref) {
  const theme = useTheme();
  const disabled = !onPress;
  const fills = { lime: theme.accent, mist: theme.mist, danger: theme.danger };
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: disabled ? theme.gray5 : fills[tone], opacity: pressed && !disabled ? 0.8 : 1 },
        style,
      ]}
    >
      <Text style={[bold ? Typography.homeButton : Typography.homeBody, styles.centered, { color: disabled ? theme.gray3 : theme.forest }]}>
        {label}
      </Text>
    </Pressable>
  );
});

/** The Mist error card and Lime Retry (Figma community-volunteer-error). Not found uses it too. */
export function VolunteerErrorCard({ title, onRetry }: { title: string; onRetry: () => void }) {
  const theme = useTheme();
  return (
    <View style={styles.errorBlock}>
      <View accessibilityRole="alert" style={[styles.errorCard, { backgroundColor: theme.mist, shadowColor: theme.navShadow }]}>
        <View style={styles.errorIcon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <VolunteerErrorIcon />
        </View>
        <View style={styles.grow}>
          <Text style={[Typography.homeSmall, { color: theme.forest }]}>{title}</Text>
          <Text style={[Typography.homeCaption, { color: theme.gray2 }]}>Please try again in a moment.</Text>
        </View>
        <View style={styles.icon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <VolunteerRepeatIcon />
        </View>
      </View>
      <VolunteerButton label="Retry" tone="lime" onPress={onRetry} />
    </View>
  );
}

/** A Mist skeleton bar from the loading frame. */
export function SkeletonBar({ width, height }: { width: number; height: number }) {
  const theme = useTheme();
  return <View style={[styles.skeleton, { width, height, backgroundColor: theme.mist }]} />;
}

/** The heading under a volunteer page's sections ("What you'll do", "Safety"). */
export function VolunteerSection({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[Typography.heading5, { color: theme.forest }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    gap: VolunteerLayout.textGap,
    width: VolunteerLayout.backWidth,
    height: VolunteerLayout.backHeight,
    borderRadius: Radii.round,
  },
  icon: { width: Sizes.homeIcon, height: Sizes.homeIcon, alignItems: 'center', justifyContent: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: VolunteerLayout.chipGap,
    minHeight: VolunteerLayout.chipHeight,
    paddingHorizontal: VolunteerLayout.chipPaddingX,
    borderRadius: Radii.round,
  },
  todayIcon: { width: VolunteerLayout.todayIcon, height: VolunteerLayout.todayIcon, alignItems: 'center', justifyContent: 'center' },
  // TODO(design): the frame's ring reads as a muted Leaf on Lime; its opacity isn't exported.
  todayRing: { alignItems: 'center', justifyContent: 'center', opacity: 0.4 },
  button: {
    minHeight: Sizes.homeButton,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: VolunteerLayout.cardPadding,
    borderRadius: Radii.round,
  },
  centered: { textAlign: 'center' },
  errorBlock: { gap: VolunteerLayout.cardGap },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: VolunteerLayout.errorCardGap,
    padding: VolunteerLayout.cardPadding,
    borderRadius: Radii.homeCommunity,
    shadowOffset: { width: 0, height: HomeLayout.navShadowOffsetY },
    shadowOpacity: 1,
    shadowRadius: HomeLayout.navShadowRadius,
    elevation: HomeLayout.navShadowOffsetY,
  },
  errorIcon: {
    width: VolunteerLayout.errorIcon,
    height: VolunteerLayout.errorIcon,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '60deg' }],
  },
  grow: { flex: 1, minWidth: 0, gap: HomeLayout.textGap },
  skeleton: { borderRadius: Radii.round, maxWidth: '100%' },
  section: { gap: VolunteerLayout.sectionGap },
});
