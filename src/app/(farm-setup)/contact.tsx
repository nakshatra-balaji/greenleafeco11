import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FarmColors } from '@/constants/farm-theme';
import { FarmSetupNavigation } from '@/components/farm-navigation';
import { FarmSetupHeader } from '@/components/farm-setup-header';
import { Button } from '@/components/button';
import { ErrorBanner } from '@/components/error-banner';
import { SetupSteps } from '@/components/setup-steps';
import { TextField, type FieldValidation } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { isAppError, mapError } from '@/services/errors';
import { createFarm, updateContact } from '@/services/farm-service';
import {
  farmNameError,
  nameError,
  optionalEmailError,
  optionalPhoneError,
} from '@/utils/account-validation';

type ContactField = 'farmName' | 'contactPerson' | 'contactPhone' | 'contactEmail';

export default function FarmContactScreen() {
  const theme = useTheme();
  const auth = useAuth();
  const router = useRouter();
  const { edit } = useLocalSearchParams<{ edit?: string }>();

  // Contact person and email start from the account, as in the prototype.
  const [fields, setFields] = useState<Record<ContactField, string>>({
    farmName: auth.farm?.farm_name ?? '',
    contactPerson: auth.farm?.contact_person ?? auth.profile?.name ?? '',
    contactPhone: auth.farm?.contact_phone ?? '',
    contactEmail: auth.farm?.contact_email ?? auth.session?.user?.email ?? '',
  });
  // A field shows its error only after the person has left it, so the form never opens in an error state.
  const [touched, setTouched] = useState<Partial<Record<ContactField, boolean>>>({});
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fieldErrors: Partial<Record<ContactField, string>> = {
    farmName: farmNameError(fields.farmName),
    contactPerson: nameError(fields.contactPerson),
    contactPhone: optionalPhoneError(fields.contactPhone),
    contactEmail: optionalEmailError(fields.contactEmail),
  };
  const formValid = Object.values(fieldErrors).every((message) => !message);
  const allComplete =
    formValid && Object.values(fields).every((value) => value.trim().length > 0);

  function setField(field: ContactField, value: string) {
    setFields((current) => ({ ...current, [field]: value }));
  }

  function validationFor(field: ContactField): FieldValidation {
    const message = fieldErrors[field];

    if (message && touched[field]) {
      return { status: 'error', message };
    }

    return { status: 'none' };
  }

  function fieldProps(field: ContactField, label: string, placeholder: string) {
    return {
      rounded: true,
      editable: !loading,
      label,
      onBlur: () => setTouched((current) => ({ ...current, [field]: true })),
      onChangeText: (text: string) => setField(field, text),
      placeholder,
      validation: validationFor(field),
      value: fields[field],
    };
  }

  async function handleNext() {
    if (!formValid || loading) {
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    const optional = (value: string) => value.trim() || null;

    try {
      const input = {
        farmName: fields.farmName.trim(),
        contactPerson: optional(fields.contactPerson),
        contactPhone: optional(fields.contactPhone),
        contactEmail: optional(fields.contactEmail),
      };
      if (auth.farm) await updateContact(auth.farm.id, input);
      else await createFarm(input);
      await auth.reload();
      router.replace('/location');
    } catch (error) {
      const appError = isAppError(error) ? error : mapError(error);
      setErrorMessage(appError.message);
      setLoading(false);
    }
  }

  if (auth.farm && edit !== '1') {
    const farm = auth.farm;
    const hasLocation = [farm.address_street, farm.address_city, farm.address_state, farm.address_zip].every((value) => value?.trim());
    return <Redirect href={hasLocation ? '/profile' : '/location'} />;
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: FarmColors.canvas }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
          <View style={styles.content}>
            <FarmSetupHeader />
            <SetupSteps current={1} currentComplete={allComplete} />
            <View style={styles.intro}>
              <ThemedText accessibilityRole="header" style={[styles.title, { color: theme.forest }]}>
                Farm Contact
              </ThemedText>
              <ThemedText style={[styles.subtitle, { color: theme.gray3 }]}>
                Tell us about your farm and how to reach you.
              </ThemedText>
            </View>
            <View style={styles.fields}>
              <TextField
                {...fieldProps('farmName', 'Farm Name', 'e.g. Sun Valley Organic Farm')}
                autoCapitalize="words"
              />
              <TextField
                {...fieldProps('contactPerson', 'Contact Person', 'e.g. Maria Rodriguez')}
                autoCapitalize="words"
                autoComplete="name"
                textContentType="name"
              />
              <TextField
                {...fieldProps('contactPhone', 'Phone Number', 'e.g. +1 (555) 019-2834')}
                autoComplete="tel"
                keyboardType="phone-pad"
                textContentType="telephoneNumber"
              />
              <TextField
                {...fieldProps('contactEmail', 'Email Address', 'e.g. maria@sunvalleyfarm.com')}
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
              />
            </View>
            {allComplete ? (
              <View style={[styles.complete, { backgroundColor: FarmColors.accent }]}>
                <ThemedText style={[styles.completeText, { color: theme.forest }]}>
                  ✓ All fields complete — ready to continue!
                </ThemedText>
              </View>
            ) : null}
            {loading ? (
              <ThemedText style={[styles.subtitle, { color: theme.gray3 }]}>Loading…</ThemedText>
            ) : null}
            {errorMessage ? <ErrorBanner message={errorMessage} /> : null}
            <View style={styles.footer}>
              {/* Provisional sign-out (auth-implementation-plan.md 4.6): step 1 has no Back, so this is the way out. */}
              <Pressable
                accessibilityRole="link"
                style={{ minHeight: 48, justifyContent: 'center' }}
                hitSlop={Spacing.two}
                disabled={loading}
                accessibilityState={{ disabled: loading }}
                onPress={async () => { try { await auth.signOut(); } catch { setErrorMessage('Unable to sign out. Please try again.'); } }}
              >
                <ThemedText style={[styles.link, { color: theme.primary }]}>Sign out</ThemedText>
              </Pressable>
              <Button rounded color={FarmColors.primary}
                disabled={!formValid || loading}
                fullWidth={false}
                label="Next Step →"
                onPress={handleNext}
              />
            </View>
          </View>
        </ScrollView>
        <FarmSetupNavigation />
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
    padding: Spacing.four,
  },
  content: {
    width: '100%',
    maxWidth: Sizes.maxAuthWidth,
    gap: Spacing.stack,
  },
  intro: {
    gap: Spacing.one,
  },
  title: {
    ...Typography.heading5,
  },
  subtitle: {
    ...Typography.homeSmall,
  },
  fields: {
    gap: Spacing.three,
  },
  complete: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radii.round,
  },
  completeText: {
    ...Typography.homeSmallBold,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.three,
    paddingBottom: Spacing.two,
  },
  link: {
    ...Typography.homeSmallBold,
  },
});
