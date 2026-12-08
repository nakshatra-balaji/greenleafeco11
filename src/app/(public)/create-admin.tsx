import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandHeader } from '@/components/brand-header';
import { ErrorBanner } from '@/components/error-banner';
import { LockChipIcon } from '@/components/icons';
import { HomeActionButton } from '@/components/role-home-ui';
import { TextField, type FieldValidation } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Sizes, Spacing, Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { adminExists, signUp } from '@/services/auth-service';
import { isAppError, mapError } from '@/services/errors';
import {
  validateAccountFields,
  type AccountField,
  type AccountFields,
} from '@/utils/account-validation';

// The sign-up trigger's message when another first administrator won the race.
const ADMIN_TAKEN_MESSAGE = 'An administrator already exists.';

const EMPTY_FIELDS: AccountFields = { name: '', email: '', password: '', confirmPassword: '' };

type SetupState = 'checking' | 'open' | 'closed';

export default function CreateAdminScreen() {
  const { reload } = useAuth();
  // First-run setup is only for while no administrator exists (api.md §3).
  const [setupState, setSetupState] = useState<SetupState>('checking');
  const [fields, setFields] = useState<AccountFields>(EMPTY_FIELDS);
  // A field shows its error only after the person has left it, so the form never opens in an error state.
  const [touched, setTouched] = useState<Partial<Record<AccountField, boolean>>>({});
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [adminTaken, setAdminTaken] = useState(false);

  useEffect(() => {
    let active = true;

    adminExists()
      .then((exists) => {
        if (active) {
          setSetupState(exists ? 'closed' : 'open');
        }
        if (active && exists) {
          // Refresh the signed-in state, so the routing rules return to Landing.
          void reload();
        }
      })
      .catch(() => {
        // The sign-up trigger still enforces the rule, so let the person try.
        if (active) {
          setSetupState('open');
        }
      });

    return () => {
      active = false;
    };
  }, [reload]);

  if (setupState === 'closed') {
    return null;
  }

  const fieldErrors = validateAccountFields(fields);
  const formValid = Object.keys(fieldErrors).length === 0;
  const formLocked = loading || adminTaken;

  function setField(field: AccountField, value: string) {
    setFields((current) => ({ ...current, [field]: value }));
  }

  function markTouched(field: AccountField) {
    setTouched((current) => ({ ...current, [field]: true }));
  }

  function validationFor(field: AccountField): FieldValidation {
    const message = fieldErrors[field];

    if (message && touched[field]) {
      return { status: 'error', message };
    }

    if (!message) {
      return { status: 'success' };
    }

    return { status: 'none' };
  }

  async function handleSubmit() {
    if (!formValid || formLocked) {
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    const name = fields.name.trim();

    try {
      await signUp({ email: fields.email.trim(), password: fields.password, name, role: 'admin' });
      // The routing rules open Home once the admin is signed in.
      // TODO(design): Flow 5 assumes the Admin Dashboard; everyone lands on the shared Home for now.
    } catch (error) {
      let taken = false;

      try {
        taken = await adminExists();
      } catch {
        // Fall back to the sign-up error below.
      }

      if (taken) {
        setAdminTaken(true);
        setErrorMessage(ADMIN_TAKEN_MESSAGE);
      } else {
        const appError = isAppError(error) ? error : mapError(error);
        setErrorMessage(appError.message);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: Wundergrow.canvas }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.content}>
            <BrandHeader />
            <View style={styles.sectionHeader}>
              <ThemedText style={[styles.sectionLabel, { color: Wundergrow.darkGray }]}>
                PROGRAM SETUP
              </ThemedText>
              <View style={[styles.divider, { backgroundColor: Wundergrow.mist }]} />
            </View>
            <View style={styles.intro}>
              <ThemedText
                accessibilityRole="header"
                style={[styles.title, { color: Wundergrow.forest }]}
              >
                Create Admin Account
              </ThemedText>
              <ThemedText style={[styles.subtitle, { color: Wundergrow.forest }]}>
                Set up the first administrator for the wundergrow pilot program.
              </ThemedText>
            </View>
            <View
              accessibilityLabel="Role: Administrator (locked)"
              style={styles.roleChip}
            >
              <View accessible={false} importantForAccessibility="no" accessibilityElementsHidden>
                <LockChipIcon />
              </View>
              <ThemedText style={[styles.roleChipLabel, { color: Wundergrow.darkGray }]}>
                Role: Administrator
              </ThemedText>
            </View>
            {setupState === 'checking' ? (
              <ThemedText style={[styles.loading, { color: Wundergrow.darkGray }]}>Loading…</ThemedText>
            ) : (
              <View
                style={[styles.card, { backgroundColor: Wundergrow.white, borderColor: Wundergrow.mist }]}
              >
                {/* TODO(design): the frame's fields show icons; the shared wundergrow field has none. */}
                <TextField
                  autoCapitalize="words"
                  autoComplete="name"
                  editable={!formLocked}
                  icon="user"
                  label="Full Name"
                  onBlur={() => markTouched('name')}
                  onChangeText={(text) => setField('name', text)}
                  placeholder="e.g. Maria Santos"
                  textContentType="name"
                  validation={validationFor('name')}
                  value={fields.name}
                  wundergrow="small"
                />
                <TextField
                  autoComplete="email"
                  editable={!formLocked}
                  icon="mail"
                  keyboardType="email-address"
                  label="Email Address"
                  onBlur={() => markTouched('email')}
                  onChangeText={(text) => setField('email', text)}
                  placeholder="e.g. maria@farm.com"
                  textContentType="emailAddress"
                  validation={validationFor('email')}
                  value={fields.email}
                  wundergrow="small"
                />
                <TextField
                  autoComplete="new-password"
                  editable={!formLocked}
                  icon="user-key"
                  label="Password"
                  onBlur={() => markTouched('password')}
                  onChangeText={(text) => setField('password', text)}
                  placeholder="Minimum 8 characters"
                  secureTextEntry
                  showPasswordToggle
                  textContentType="newPassword"
                  validation={validationFor('password')}
                  value={fields.password}
                  wundergrow="small"
                />
                <TextField
                  autoComplete="new-password"
                  editable={!formLocked}
                  icon="user-key"
                  label="Confirm Password"
                  onBlur={() => markTouched('confirmPassword')}
                  onChangeText={(text) => setField('confirmPassword', text)}
                  placeholder="Repeat your password"
                  secureTextEntry
                  showPasswordToggle
                  textContentType="newPassword"
                  validation={validationFor('confirmPassword')}
                  value={fields.confirmPassword}
                  wundergrow="small"
                />
                {loading ? (
                  <ThemedText style={[styles.loading, { color: Wundergrow.darkGray }]}>Loading…</ThemedText>
                ) : null}
                {errorMessage ? <ErrorBanner message={errorMessage} /> : null}
                <HomeActionButton
                  variant="staff"
                  label="CREATE ADMIN ACCOUNT"
                  onPress={!formValid || formLocked ? undefined : handleSubmit}
                />
                {adminTaken ? (
                  // TODO(design): the "someone else became admin first" state is not designed.
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel="Back"
                    // An admin now exists, so refreshing returns to Landing.
                    onPress={() => void reload()}
                    style={styles.back}
                  >
                    <ThemedText style={[styles.backLabel, { color: Wundergrow.darkGray }]}>
                      ← Back
                    </ThemedText>
                  </Pressable>
                ) : null}
              </View>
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
    paddingTop: 12,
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
    ...WundergrowType.caption,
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
    ...WundergrowType.h2,
  },
  subtitle: {
    ...WundergrowType.body,
  },
  roleChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.fieldGap,
    paddingLeft: Spacing.iconGap,
    paddingRight: 12,
    paddingVertical: Spacing.fieldGap,
  },
  roleChipLabel: {
    ...WundergrowType.caption,
  },
  card: {
    width: '100%',
    gap: Spacing.three,
    padding: Spacing.stack,
    borderWidth: 1,
    borderRadius: WundergrowLayout.cardRadius,
    boxShadow: `0px 6px 20px ${Wundergrow.navShadow}`,
  },
  loading: {
    ...WundergrowType.small,
  },
  back: {
    alignSelf: 'center',
    paddingVertical: Spacing.two,
    minHeight: 34,
    justifyContent: 'center',
  },
  backLabel: {
    ...WundergrowType.smallStrong,
  },
});
