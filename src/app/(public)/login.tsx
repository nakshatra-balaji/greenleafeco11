import { useState } from 'react';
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

import { Button } from '@/components/button';
import { FarmSetupHeader, WundergrowHero } from '@/components/farm-setup-header';
import { WgBackIcon } from '@/components/wundergrow-icons';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Sizes, Spacing, Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
import { signIn, signOut } from '@/services/auth-service';
import { isAppError, mapError } from '@/services/errors';
import { getCurrentProfile } from '@/services/profile-service';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canSignIn = !loading && !!email.trim() && !!password;

  async function handleSignIn() {
    if (!canSignIn) return;
    setLoading(true);
    setErrorMessage(null);

    try {
      await signIn({ email: email.trim(), password });

      // A login without a profile can't use the app, so sign it straight back
      // out. Otherwise the routing rules open the role's home.
      try {
        await getCurrentProfile();
      } catch (profileError) {
        try {
          await signOut();
        } catch {
          // Keep the profile error for the form.
        }
        throw profileError;
      }
    } catch (error) {
      const appError = isAppError(error) ? error : mapError(error);
      setErrorMessage(appError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <WundergrowHero><FarmSetupHeader /></WundergrowHero>
          <View style={styles.page}>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Back"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              style={styles.back}
            >
              <WgBackIcon />
              <ThemedText style={styles.backLabel}>Back</ThemedText>
            </Pressable>
            <View style={styles.content}>
              <ThemedText accessibilityRole="header" style={styles.title}>
                Log in
              </ThemedText>
              {errorMessage ? (
                <ThemedText accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
                  {errorMessage}
                </ThemedText>
              ) : null}
              <View style={styles.fields}>
                <TextField
                  wundergrow
                  autoComplete="email"
                  editable={!loading}
                  error={errorMessage !== null}
                  icon="mail"
                  keyboardType="email-address"
                  label="Email Address"
                  onChangeText={setEmail}
                  placeholder="e.g. maria@farm.com"
                  textContentType="emailAddress"
                  value={email}
                />
                <View style={styles.passwordGroup}>
                  <TextField
                    wundergrow
                    autoComplete="password"
                    editable={!loading}
                    error={errorMessage !== null}
                    icon="user-key"
                    label="Password"
                    onChangeText={setPassword}
                    placeholder="Enter your password"
                    secureTextEntry
                    showPasswordToggle
                    textContentType="password"
                    value={password}
                  />
                  <View style={styles.forgotRow}>
                    <Pressable
                      accessibilityRole="link"
                      accessibilityLabel="Forgot password?"
                      hitSlop={Spacing.two}
                      onPress={() => router.push('/forgot-password')}
                    >
                      <ThemedText style={styles.link}>Forgot password?</ThemedText>
                    </Pressable>
                  </View>
                </View>
              </View>
              {loading ? <ThemedText style={styles.loading}>Loading…</ThemedText> : null}
              <View style={styles.actions}>
                <Button wundergrow label="Log in" accessibilityLabel="Log In" disabled={!canSignIn} onPress={handleSignIn} />
                <View style={styles.signUpRow}>
                  <ThemedText style={styles.signUpPrompt}>New to wundergrow?</ThemedText>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel="Sign up"
                    hitSlop={Spacing.two}
                    style={{ minHeight: 48, justifyContent: 'center' }}
                    onPress={() => router.replace('/')}
                  >
                    <ThemedText style={styles.link}>Sign up</ThemedText>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Wundergrow.canvas },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, alignItems: 'center', gap: WundergrowLayout.sectionGap },
  page: { width: '100%', maxWidth: Sizes.maxAuthWidth, paddingHorizontal: 6 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 7, minHeight: 48 },
  backLabel: { ...WundergrowType.body, color: Wundergrow.forest },
  content: { width: '100%', paddingHorizontal: 14, paddingTop: 25, paddingBottom: 30, gap: 25 },
  title: { ...WundergrowType.h2, color: Wundergrow.forest },
  // Error on canvas is 3.18:1 (reported); the frame uses it.
  error: { ...WundergrowType.caption, color: Wundergrow.error },
  fields: { width: '100%', gap: WundergrowLayout.pageGap },
  passwordGroup: { gap: WundergrowLayout.fieldGap },
  loading: { ...WundergrowType.small, color: Wundergrow.darkGray },
  forgotRow: { width: '100%', alignItems: 'flex-end' },
  link: { ...WundergrowType.small, color: Wundergrow.leaf },
  actions: { width: '100%', alignItems: 'center', gap: WundergrowLayout.pageGap },
  signUpRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 4 },
  signUpPrompt: { ...WundergrowType.small, color: Wundergrow.darkGray },
});
