import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandHeader } from '@/components/brand-header';
import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const NO_VALIDATION = { status: 'none' } as const;

function ignoreChange() {}

/**
 * Accept Invitation (Flow 4), layout only.
 *
 * TODO: inert until the invitation backend exists (auth-implementation-plan.md 2.5,
 * api.md §6.11). The real screen reads the invite session from the link's URL
 * fragment, shows the invitee's name and email from it (locked), sets the
 * password, calls complete_invitation(), and shows an "invalid or expired link"
 * state on any link error.
 */
export default function AcceptInviteScreen() {
  const theme = useTheme();

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.white }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.content}>
          <BrandHeader />
          <View style={styles.sectionHeader}>
            <ThemedText style={[styles.sectionLabel, { color: theme.gray3 }]}>INVITATION</ThemedText>
            <View style={[styles.divider, { backgroundColor: theme.gray4 }]} />
          </View>
          <View style={styles.intro}>
            <ThemedText accessibilityRole="header" style={[styles.title, { color: theme.black }]}>
              Accept Your Invitation
            </ThemedText>
            <ThemedText style={[styles.subtitle, { color: theme.gray3 }]}>
              An admin has invited you to join Green Leaf&apos;s pilot program as a reviewer.
            </ThemedText>
          </View>
          <View style={styles.role}>
            <ThemedText style={[styles.roleIntro, { color: theme.gray3 }]}>
              You&apos;ve been invited as:
            </ThemedText>
            <View style={[styles.rolePill, { backgroundColor: theme.primary }]}>
              <ThemedText style={[styles.rolePillLabel, { color: theme.white }]}>
                Authorized Reviewer
              </ThemedText>
            </View>
          </View>
          <View style={[styles.card, { backgroundColor: theme.white, borderColor: theme.gray4 }]}>
            <TextField
              helperText="Pre-filled from invitation"
              icon="user"
              label="Full Name"
              locked
              onChangeText={ignoreChange}
              placeholder=""
              value=""
            />
            <TextField
              icon="mail"
              label="Email Address"
              locked
              onChangeText={ignoreChange}
              placeholder=""
              value=""
            />
            <TextField
              editable={false}
              icon="user-key"
              label="Password"
              onChangeText={ignoreChange}
              placeholder="Minimum 8 characters"
              secureTextEntry
              showPasswordToggle
              validation={NO_VALIDATION}
              value=""
            />
            <TextField
              editable={false}
              icon="user-key"
              label="Confirm Password"
              onChangeText={ignoreChange}
              placeholder="Repeat your password"
              secureTextEntry
              showPasswordToggle
              validation={NO_VALIDATION}
              value=""
            />
            <Button disabled label="ACTIVATE ACCOUNT" />
          </View>
          <ThemedText style={[styles.footnote, { color: theme.gray3 }]}>
            This invitation link is unique to you and expires in 24 hours.
          </ThemedText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    paddingTop: Spacing.four,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.five + Spacing.two,
  },
  content: {
    width: '100%',
    maxWidth: Sizes.maxAuthWidth,
    gap: Spacing.stack,
  },
  sectionHeader: {
    width: '100%',
    gap: 12,
  },
  sectionLabel: {
    ...Typography.bodySmallBold,
  },
  divider: {
    width: '100%',
    height: 1,
  },
  intro: {
    width: '100%',
    gap: Spacing.two,
  },
  title: {
    ...Typography.heading4,
  },
  subtitle: {
    ...Typography.bodySmall,
  },
  role: {
    gap: Spacing.fieldGap,
  },
  roleIntro: {
    ...Typography.bodySmall,
  },
  rolePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: Spacing.fieldGap,
    borderRadius: Radii.round,
  },
  rolePillLabel: {
    ...Typography.bodySmallBold,
  },
  card: {
    width: '100%',
    gap: Spacing.three,
    padding: Spacing.stack,
    borderWidth: 1,
    borderRadius: Radii.panel,
    boxShadow: '0px 4px 6px rgba(0, 0, 0, 0.05)',
  },
  footnote: {
    ...Typography.bodySmall,
    textAlign: 'center',
  },
});
