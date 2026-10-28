import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandHeader } from '@/components/brand-header';
import { Button } from '@/components/button';
import { ErrorBanner } from '@/components/error-banner';
import { TextField, type FieldValidation } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { getOpenedUrl, openedRoute } from '@/hooks/use-opened-route';
import { useTheme } from '@/hooks/use-theme';
import { isAppError, mapError } from '@/services/errors';
import {
  finishInvitation,
  openInvitation,
  readInvitationLink,
  type InvitationCredentials,
} from '@/services/invitation-service';
import { validateAccountFields } from '@/utils/account-validation';

type PasswordField = 'password' | 'confirmPassword';

// What the app was opened with: an invitation link's session, a link that
// carries an error (expired, used, replaced, or invalid), or no link at all.
type OpenedLink = { credentials: InvitationCredentials } | { invalid: true } | null;

function readOpenedLink(): OpenedLink {
  const openedUrl = getOpenedUrl();
  if (!openedUrl || openedRoute(openedUrl) !== '/accept-invite') {
    return null;
  }

  try {
    return { credentials: readInvitationLink(openedUrl) };
  } catch {
    return { invalid: true };
  }
}

/**
 * Accept Invitation (Flow 4, api.md §6.11). Opening the link signs the invitee
 * in from the link's session, which keeps them here until they set a password
 * (the routing rules hold a pending invitee on this screen). Activating sets
 * the password and completes the invitation, and the routing rules open Home.
 */
export default function AcceptInviteScreen() {
  const theme = useTheme();
  const router = useRouter();
  const auth = useAuth();
  const [link] = useState(readOpenedLink);
  const opening = useRef(false);

  const [openFailed, setOpenFailed] = useState(false);
  const [fields, setFields] = useState({ password: '', confirmPassword: '' });
  // A field shows its error only after the person has left it, so the form never opens in an error state.
  const [touched, setTouched] = useState<Partial<Record<PasswordField, boolean>>>({});
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const pending = auth.status === 'signedIn' && auth.invitationIsPending && auth.profile !== null;
  const credentials = link && 'credentials' in link ? link.credentials : null;

  useEffect(() => {
    if (pending || !credentials || opening.current || auth.status !== 'signedOut') {
      return;
    }

    opening.current = true;
    // Signing in reloads the signed-in state; this screen then shows the form.
    openInvitation(credentials).catch(() => setOpenFailed(true));
  }, [auth.status, credentials, pending]);

  const fieldErrors = validateAccountFields({
    name: auth.profile?.name ?? '',
    email: auth.session?.user?.email ?? '',
    ...fields,
  });
  const formValid = !fieldErrors.password && !fieldErrors.confirmPassword;

  function validationFor(field: PasswordField): FieldValidation {
    const message = fieldErrors[field];

    if (message && touched[field]) {
      return { status: 'error', message };
    }

    return message ? { status: 'none' } : { status: 'success' };
  }

  async function handleActivate() {
    if (!formValid || loading) {
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      await finishInvitation(fields.password);
      // The invitation is no longer pending, so the routing rules open Home.
      await auth.reload();
    } catch (error) {
      const appError = isAppError(error) ? error : mapError(error);
      setErrorMessage(appError.message);
      setLoading(false);
    }
  }

  const isAdmin = auth.profile?.role === 'admin';

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.white }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.content}>
            <BrandHeader />
            <View style={styles.sectionHeader}>
              <ThemedText style={[styles.sectionLabel, { color: theme.gray3 }]}>INVITATION</ThemedText>
              <View style={[styles.divider, { backgroundColor: theme.gray4 }]} />
            </View>
            {pending ? (
              <>
                <View style={styles.intro}>
                  <ThemedText accessibilityRole="header" style={[styles.title, { color: theme.black }]}>
                    Accept Your Invitation
                  </ThemedText>
                  <ThemedText style={[styles.subtitle, { color: theme.gray3 }]}>
                    An admin has invited you to join Green Leaf&apos;s pilot program as{' '}
                    {isAdmin ? 'an administrator' : 'a reviewer'}.
                  </ThemedText>
                </View>
                <View style={styles.role}>
                  <ThemedText style={[styles.roleIntro, { color: theme.gray3 }]}>
                    You&apos;ve been invited as:
                  </ThemedText>
                  <View style={[styles.rolePill, { backgroundColor: theme.primary }]}>
                    <ThemedText style={[styles.rolePillLabel, { color: theme.white }]}>
                      {isAdmin ? 'Administrator' : 'Authorized Reviewer'}
                    </ThemedText>
                  </View>
                </View>
                <View style={[styles.card, { backgroundColor: theme.white, borderColor: theme.gray4 }]}>
                  <TextField
                    helperText="Pre-filled from invitation"
                    icon="user"
                    label="Full Name"
                    locked
                    onChangeText={() => {}}
                    placeholder=""
                    value={auth.profile?.name ?? ''}
                  />
                  <TextField
                    icon="mail"
                    label="Email Address"
                    locked
                    onChangeText={() => {}}
                    placeholder=""
                    value={auth.session?.user?.email ?? ''}
                  />
                  <TextField
                    autoComplete="new-password"
                    editable={!loading}
                    icon="user-key"
                    label="Password"
                    onBlur={() => setTouched((current) => ({ ...current, password: true }))}
                    onChangeText={(text) => setFields((current) => ({ ...current, password: text }))}
                    placeholder="Minimum 8 characters"
                    secureTextEntry
                    showPasswordToggle
                    textContentType="newPassword"
                    validation={validationFor('password')}
                    value={fields.password}
                  />
                  <TextField
                    autoComplete="new-password"
                    editable={!loading}
                    icon="user-key"
                    label="Confirm Password"
                    onBlur={() => setTouched((current) => ({ ...current, confirmPassword: true }))}
                    onChangeText={(text) =>
                      setFields((current) => ({ ...current, confirmPassword: text }))
                    }
                    placeholder="Repeat your password"
                    secureTextEntry
                    showPasswordToggle
                    textContentType="newPassword"
                    validation={validationFor('confirmPassword')}
                    value={fields.confirmPassword}
                  />
                  {loading ? (
                    <ThemedText style={[styles.subtitle, { color: theme.gray3 }]}>Loading…</ThemedText>
                  ) : null}
                  {errorMessage ? <ErrorBanner message={errorMessage} /> : null}
                  <Button
                    disabled={!formValid || loading}
                    label="ACTIVATE ACCOUNT"
                    onPress={handleActivate}
                  />
                </View>
                <ThemedText style={[styles.footnote, { color: theme.gray3 }]}>
                  This invitation link is unique to you and expires in 24 hours.
                </ThemedText>
              </>
            ) : credentials && !openFailed ? (
              <>
                <ThemedText accessibilityRole="header" style={[styles.title, { color: theme.black }]}>
                  Accept Your Invitation
                </ThemedText>
                <ThemedText style={[styles.subtitle, { color: theme.gray3 }]}>Loading…</ThemedText>
              </>
            ) : (
              // TODO(design): the "invalid or expired link" state isn't designed (ui-spec §9).
              <>
                <ThemedText accessibilityRole="header" style={[styles.title, { color: theme.black }]}>
                  Accept Your Invitation
                </ThemedText>
                <ErrorBanner message="This invitation link is invalid or has expired." />
                <ThemedText style={[styles.subtitle, { color: theme.gray3 }]}>
                  Ask an administrator to send you a new invitation.
                </ThemedText>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel="Back"
                  onPress={() => router.replace('/')}
                  style={styles.back}
                >
                  <ThemedText style={[styles.backLabel, { color: theme.gray3 }]}>← Back</ThemedText>
                </Pressable>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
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
  back: {
    alignSelf: 'flex-start',
    paddingVertical: Spacing.two,
    minHeight: 34,
    justifyContent: 'center',
  },
  backLabel: {
    ...Typography.bodySmallBold,
  },
});
