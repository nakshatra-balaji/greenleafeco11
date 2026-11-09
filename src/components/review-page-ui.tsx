// Shared pieces of the reviewer's detail screens: Review Submission (plan 4.6)
// and the decision screens (4.7), from the Figma evidence-review-* frames.
// Calm mode (ui-spec §1): 12px radii, quiet surfaces, no bottom nav (§3.8:
// detail screens replace tabs with "Back to {parent}").

import { type ReactNode, useEffect, useRef } from 'react';
import { AccessibilityInfo, findNodeHandle, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ReviewBackChevronIcon } from '@/components/icons';
import { HomeHeader } from '@/components/role-home-ui';
import { HomeLayout, MobileLayout, Radii, Sizes, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function ReviewPage({ pageTitle, children }: { pageTitle: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.canvas }]}>
      <View style={[styles.column, styles.header]}>
        <HomeHeader variant="staff" pageTitle={pageTitle} />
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
      {/* Leaf text on Canvas is 2.99:1 (ui-spec §5); kept as in the frames. */}
      <Text style={[Typography.homeSmallBold, styles.semibold, { color: theme.primary }]}>{label}</Text>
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
    <Text ref={ref} accessibilityRole="header" style={[Typography.heading5, { color: theme.forest }]}>
      {children}
    </Text>
  );
}

/** A small sentence-case section label. The frames use uppercase (ui-spec §2 Typography). */
export function ReviewSectionLabel({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <Text accessibilityRole="header" style={[Typography.homeCaption, styles.bold, { color: theme.gray2 }]}>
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
          borderColor: disabled ? theme.gray5 : { danger: theme.danger, warning: theme.warning, neutral: theme.gray4 }[tone],
        },
      ]}
    >
      <Text style={[Typography.homeButton, { color: disabled ? theme.gray3 : theme.forest }]}>{label}</Text>
    </Pressable>
  );
}

/** A centered text button, like Cancel on the confirm screens. */
export function ReviewTextButton({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.textButton}>
      <Text style={[Typography.homeSmall, styles.medium, { color: theme.forest }]}>{label}</Text>
    </Pressable>
  );
}

/** Farm and criterion rows (the confirm screens' context card). */
export function ReviewContextCard({ farm, criterion }: { farm: string; criterion: string }) {
  const theme = useTheme();
  const rows = [
    { label: 'Farm', value: farm, color: theme.forest },
    // Leaf text on Mist fails 4.5:1 (ui-spec §5); kept as in the frames.
    { label: 'Criterion', value: criterion, color: theme.primary },
  ];
  return (
    <View style={[styles.context, { backgroundColor: theme.mist }]}>
      {rows.map((row) => (
        <View key={row.label} accessible accessibilityLabel={`${row.label}: ${row.value}`} style={styles.contextRow}>
          <Text style={[Typography.homeCaption, styles.bold, styles.contextLabel, { color: theme.gray2 }]}>{row.label}</Text>
          <Text style={[Typography.homeSmallBold, styles.grow, { color: row.color }]}>{row.value}</Text>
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
    paddingHorizontal: MobileLayout.pagePadding,
    paddingTop: MobileLayout.pagePadding,
    paddingBottom: HomeLayout.reviewPaddingBottom,
    gap: HomeLayout.reviewGap,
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
  grow: { flex: 1, minWidth: 0 },
  outline: {
    minHeight: Sizes.homeButton,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: HomeLayout.rowPadding,
    borderWidth: Sizes.reviewOutlineBorder,
    borderRadius: Radii.homeStaff,
  },
  textButton: { minHeight: MobileLayout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  context: { padding: HomeLayout.rowPadding, gap: HomeLayout.itemGap, borderRadius: Radii.homeStaff },
  contextRow: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.itemGap },
  contextLabel: { width: Sizes.reviewContextLabel },
});
