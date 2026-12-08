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

import { FarmSetupNavigation } from '@/components/farm-navigation';
import { setupNextText, setupPage } from '@/components/farm-setup-page';
import { Button } from '@/components/button';
import { ErrorBanner } from '@/components/error-banner';
import { SetupSteps } from '@/components/setup-steps';
import { TextField, type FieldValidation } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing, Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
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
      wundergrow: 'small' as const,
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
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={setupPage.scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
          <View style={setupPage.content}>
            <SetupSteps current={1} currentComplete={allComplete} />
            <View style={setupPage.intro}>
              <ThemedText accessibilityRole="header" style={setupPage.title}>
                Farm Contact
              </ThemedText>
              <ThemedText style={setupPage.subtitle}>
                Tell us about your farm and how to reach you.
              </ThemedText>
            </View>
            <View style={setupPage.fields}>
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
              <View style={styles.complete}>
                <ThemedText style={styles.completeText}>
                  ✓ All fields complete — ready to continue!
                </ThemedText>
              </View>
            ) : null}
            {loading ? (
              <ThemedText style={setupPage.status}>Loading…</ThemedText>
            ) : null}
            {errorMessage ? <ErrorBanner message={errorMessage} /> : null}
            <View style={setupPage.footer}>
              {/* Provisional sign-out (auth-implementation-plan.md 4.6): step 1 has no Back, so this is the way out. */}
              <Pressable
                accessibilityRole="link"
                style={{ minHeight: 48, justifyContent: 'center' }}
                hitSlop={Spacing.two}
                disabled={loading}
                accessibilityState={{ disabled: loading }}
                onPress={async () => { try { await auth.signOut(); } catch { setErrorMessage('Unable to sign out. Please try again.'); } }}
              >
                <ThemedText style={styles.link}>Sign out</ThemedText>
              </Pressable>
              <Button wundergrow="small"
                disabled={!formValid || loading}
                fullWidth={false}
                label={setupNextText('Next Step →')}
                accessibilityLabel="Next Step →"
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
  safeArea: { flex: 1, backgroundColor: Wundergrow.canvas },
  flex: { flex: 1 },
  // TODO(design): the frames have no "all complete" note; it keeps the lime highlight.
  complete: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: WundergrowLayout.controlRadius, backgroundColor: Wundergrow.lime },
  completeText: { ...WundergrowType.small, color: Wundergrow.forest },
  link: { ...WundergrowType.smallButton, color: Wundergrow.leaf },
});
