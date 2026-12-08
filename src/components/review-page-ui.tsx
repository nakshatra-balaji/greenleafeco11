// Shared pieces of the reviewer's detail screens: Review Submission (plan 4.6)
// and the decision screens (4.7), from the Figma evidence-review-* frames.
// Uses the same rounded surfaces as reviewer Home and the farmer screens.
// Detail screens replace bottom tabs with a back link.

import { type ReactNode, useEffect, useRef } from 'react';
import { AccessibilityInfo, findNodeHandle, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ReviewBackChevronIcon } from '@/components/icons';
import { HomeHeader } from '@/components/role-home-ui';
import { ReviewerLayout } from '@/constants/reviewer-layout';
import { HomeLayout, MobileLayout, Radii, ReviewerTypography, Sizes } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function ReviewPage({ pageTitle, children }: { pageTitle: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.reviewerCanvas }]}>
      <View style={[styles.column, styles.header]}>
        <HomeHeader variant="reviewer" pageTitle={pageTitle} />
      </View>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={[styles.column, styles.content]}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** "‹ Back to Queue" in the frames. */
export function ReviewBackLink({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.back}>
      <View style={styles.backIcon}>
        <ReviewBackChevronIcon />
      </View>
      <Text style={[ReviewerTypography.smallSemibold, { color: theme.reviewerPrimary }]}>{label}</Text>
    </Pressable>
  );
}

/**
 * The page heading. Screen readers move to it when the screen opens, so focus
 * lands at the top of each new screen rather than on the control that opened it.
 */
export function ReviewPageTitle({ children }: { children: string }) {
  const theme = useTheme();
  const ref = useRef<Text>(null);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const node = ref.current && findNodeHandle(ref.current);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
  }, []);
  return (
    <Text ref={ref} accessibilityRole="header" style={[ReviewerTypography.detailTitle, { color: theme.reviewerForest }]}>
      {children}
    </Text>
  );
}

/** A small sentence-case section label. The frames use uppercase (ui-spec §2 Typography). */
export function ReviewSectionLabel({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <Text accessibilityRole="header" style={[ReviewerTypography.caption, styles.uppercase, { color: theme.reviewerForest }]}>
      {children}
    </Text>
  );
}

/**
 * Reject and Request clarification on Review Submission: white with a coloured
 * outline. `neutral` is the grey-bordered outline (ui-spec §3.1).
 */
export function ReviewOutlineButton({ label, tone, onPress }: { label: string; tone: 'danger' | 'warning' | 'neutral'; onPress?: () => void }) {
  const theme = useTheme();
  const disabled = !onPress;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.outline,
        {
          backgroundColor: theme.white,
          borderColor: disabled ? theme.reviewerDisabled : { danger: theme.danger, warning: theme.warning, neutral: theme.reviewerBorder }[tone],
        },
      ]}
    >
      <Text style={[ReviewerTypography.button, { color: theme.reviewerForest }]}>{label}</Text>
    </Pressable>
  );
}

/** A centered text button, like Cancel on the confirm screens. */
export function ReviewTextButton({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.textButton}>
      <Text style={[ReviewerTypography.smallSemibold, { color: theme.reviewerMuted }]}>{label}</Text>
    </Pressable>
  );
}

/** Farm and criterion rows (the confirm screens' context card). */
export function ReviewContextCard({ farm, criterion, submitted }: { farm: string; criterion: string; submitted?: string }) {
  const theme = useTheme();
  const rows = [
    { label: 'Farm', value: farm, color: theme.reviewerForest },
    { label: 'Criterion', value: criterion, color: theme.reviewerPrimary },
    ...(submitted ? [{ label: 'Submitted', value: submitted, color: theme.reviewerPrimary }] : []),
  ];
  return (
    <View style={[styles.context, { backgroundColor: theme.reviewerCanvas }]}>
      {rows.map((row) => (
        <View key={row.label} accessible accessibilityLabel={`${row.label}: ${row.value}`} style={styles.contextRow}>
          <Text style={[ReviewerTypography.caption, styles.uppercase, styles.contextLabel, { color: theme.reviewerMuted }]}>{row.label}</Text>
          <Text style={[ReviewerTypography.smallSemibold, styles.grow, { color: row.color }]}>{row.value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  column: { width: '100%', maxWidth: MobileLayout.contentWidth },
  header: { alignSelf: 'center' },
  scroll: { flexGrow: 1, alignItems: 'center' },
  content: {
    paddingHorizontal: ReviewerLayout.pagePadding,
    paddingTop: ReviewerLayout.pagePadding,
    paddingBottom: HomeLayout.reviewPaddingBottom,
    gap: ReviewerLayout.sectionGap,
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: HomeLayout.reviewBackGap,
    minHeight: MobileLayout.minTouchTarget,
  },
  backIcon: { width: Sizes.reviewBackIcon, height: Sizes.reviewBackIcon, alignItems: 'center', justifyContent: 'center' },
  semibold: { fontWeight: '600' },
  medium: { fontWeight: '500' },
  bold: { fontWeight: '700' },
  uppercase: { textTransform: 'uppercase' },
  grow: { flex: 1, minWidth: 0 },
  outline: {
    minHeight: ReviewerLayout.buttonHeight,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: HomeLayout.rowPadding,
    borderWidth: Sizes.reviewOutlineBorder,
    borderRadius: Radii.round,
  },
  textButton: { minHeight: MobileLayout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  context: { padding: ReviewerLayout.cardPadding, gap: HomeLayout.itemGap, borderRadius: ReviewerLayout.cardRadius },
  contextRow: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.itemGap },
  contextLabel: { width: Sizes.reviewContextLabel },
});
