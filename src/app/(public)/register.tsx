import { FarmColors } from '@/constants/farm-theme';
import { FarmSetupHeader } from '@/components/farm-setup-header';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandHeader } from '@/components/brand-header';
import { Button } from '@/components/button';
import { ConsentCheckbox } from '@/components/consent-checkbox';
import { ErrorBanner } from '@/components/error-banner';
import { TextField, type FieldValidation } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { CONSENT_VERSION } from '@/constants/consent';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { signUp, type SelfRegistrationRole } from '@/services/auth-service';
import { isAppError, mapError } from '@/services/errors';
import {
  validateAccountFields,
  type AccountField,
  type AccountFields,
} from '@/utils/account-validation';

type RoleConfig = {
  submitLabel: string;
  namePlaceholder: string;
  emailPlaceholder: string;
};

const ROLE_CONFIG: Record<SelfRegistrationRole, RoleConfig> = {
  farm: {
    submitLabel: 'CREATE FARM ACCOUNT',
    // Keep the required account-holder name alongside the supplied farm wireframes.
    namePlaceholder: 'e.g. Maria Santos',
    emailPlaceholder: 'e.g. maria@farm.com',
  },
  community_member: {
    submitLabel: 'CREATE ACCOUNT',
    namePlaceholder: 'e.g. Alex Rivera',
    emailPlaceholder: 'e.g. name@email.com',
  },
};

function isSelfRegistrationRole(value: unknown): value is SelfRegistrationRole {
  return value === 'farm' || value === 'community_member';
}

const EMPTY_FIELDS: AccountFields = { name: '', email: '', password: '', confirmPassword: '' };

export default function RegisterScreen() {
  const theme = useTheme();
  const router = useRouter();
  const auth = useAuth();
  const params = useLocalSearchParams<{ role?: string }>();
  const role = isSelfRegistrationRole(params.role) ? params.role : null;
  const config = role ? ROLE_CONFIG[role] : null;

  const [fields, setFields] = useState<AccountFields>(EMPTY_FIELDS);
  // A field shows its error only after the person has left it, so the form never opens in an error state.
  const [touched, setTouched] = useState<Partial<Record<AccountField, boolean>>>({});
  const [consented, setConsented] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!role || !config) {
    return <Redirect href="/" />;
  }

  const fieldErrors = validateAccountFields(fields);
  const formValid = Object.keys(fieldErrors).length === 0 && consented;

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

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }

  async function handleSubmit() {
    if (!role || !config || !formValid) {
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    const name = fields.name.trim();

    // Set before signing up, so the routing rules show Welcome once the new
    // account is signed in.
    auth.markJustSignedUp();

    try {
      await signUp({
        email: fields.email.trim(),
        password: fields.password,
        name,
        role,
        consentVersion: CONSENT_VERSION,
      });
    } catch (error) {
      auth.finishWelcome();
      const appError = isAppError(error) ? error : mapError(error);
      setErrorMessage(appError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: role === 'farm' ? FarmColors.canvas : theme.white }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <View style={[styles.content, role === 'farm' && styles.farmContent]}>
            {role === 'farm' ? <FarmSetupHeader /> : <BrandHeader />}
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Back"
              onPress={goBack}
              style={[styles.back, role === 'farm' && styles.farmBack]}
            >
              <ThemedText style={[styles.backLabel, { color: theme.gray3 }]}>← Back</ThemedText>
            </Pressable>
            <View style={styles.header}>
              <ThemedText
                accessibilityRole="header"
                style={[styles.title, { color: theme.primary }]}
              >
                Register
              </ThemedText>
            </View>
            <View style={styles.fields}>
              <TextField
                rounded={role === 'farm'}
                autoCapitalize="words"
                autoComplete="name"
                editable={!loading}
                icon="user"
                label="Full Name"
                onBlur={() => markTouched('name')}
                onChangeText={(text) => setField('name', text)}
                placeholder={config.namePlaceholder}
                textContentType="name"
                validation={validationFor('name')}
                value={fields.name}
              />
              <TextField
                rounded={role === 'farm'}
                autoComplete="email"
                editable={!loading}
                icon="mail"
                keyboardType="email-address"
                label="Email Address"
                onBlur={() => markTouched('email')}
                onChangeText={(text) => setField('email', text)}
                placeholder={config.emailPlaceholder}
                textContentType="emailAddress"
                validation={validationFor('email')}
                value={fields.email}
              />
              <TextField
                rounded={role === 'farm'}
                autoComplete="new-password"
                editable={!loading}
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
              />
              <TextField
                rounded={role === 'farm'}
                autoComplete="new-password"
                editable={!loading}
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
              />
            </View>
            <ConsentCheckbox
              checked={consented}
              disabled={loading}
              onChange={setConsented}
              onOpenDisclosures={() => router.push({ pathname: '/disclosures', params: { role } })}
              role={role}
            />
            {loading ? (
              <ThemedText style={[styles.loading, { color: theme.gray3 }]}>Loading…</ThemedText>
            ) : null}
            {errorMessage ? <ErrorBanner message={errorMessage} /> : null}
            <View style={styles.actions}>
              <Button
                rounded={role === 'farm'}
                color={role === 'farm' ? FarmColors.primary : undefined}
                disabled={!formValid || loading}
                label={config.submitLabel}
                onPress={handleSubmit}
              />
              <View style={styles.loginRow}>
                <ThemedText style={[styles.loginPrompt, { color: theme.gray3 }]}>
                  Already have an account?
                </ThemedText>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel="Log in"
                  hitSlop={Spacing.two}
                  style={{ minHeight: 48, justifyContent: 'center' }}
                  onPress={() => router.push('/login')}
                >
                  <ThemedText style={[styles.loginLink, { color: theme.primary }]}>
                    Log in
                  </ThemedText>
                </Pressable>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  farmContent: {
    gap: 24,
  },
  farmBack: {
    marginTop: 8,
    marginBottom: 8,
  },
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    padding: Spacing.four,
  },
  content: {
    width: '100%',
    maxWidth: Sizes.maxAuthWidth,
    gap: Spacing.stack,
  },
  back: {
    alignSelf: 'flex-start',
    paddingVertical: Spacing.two,
    minHeight: 48,
    justifyContent: 'center',
  },
  backLabel: {
    ...Typography.bodySmallBold,
  },
  header: {
    padding: Spacing.one,
  },
  title: {
    ...Typography.heading3,
  },
  fields: {
    width: '100%',
    gap: Spacing.three,
  },
  loading: {
    ...Typography.bodySmall,
  },
  actions: {
    width: '100%',
    alignItems: 'center',
    gap: 14,
    paddingTop: Spacing.two,
  },
  loginRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
  },
  loginPrompt: {
    ...Typography.bodySmall,
  },
  loginLink: {
    ...Typography.bodySmallBold,
  },
});
