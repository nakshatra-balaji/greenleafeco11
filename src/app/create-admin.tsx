import { Redirect, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Button, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAdminSetup } from '@/hooks/use-admin-setup';
import { useTheme } from '@/hooks/use-theme';
import { adminExists, signUp } from '@/services/auth-service';

export default function CreateAdminScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { status, retry } = useAdminSetup();
  const [values, setValues] = useState({ name: '', email: '', password: '', confirm: '' });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const errors = {
    name: values.name.trim().length < 2 ? 'Name must be at least 2 characters' : '',
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()) ? 'Please enter a valid email address' : '',
    password: values.password.length < 8 ? 'Password must be at least 8 characters' : '',
    confirm: values.confirm !== values.password ? "Passwords don't match" : '',
  };
  const valid = Object.values(errors).every((value) => !value);

  async function submit() {
    if (!valid || submitting.current || status !== 'available') return;
    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      if (await adminExists()) {
        setClosed(true);
        return;
      }
      const account = await signUp({
        name: values.name.trim(), email: values.email.trim(), password: values.password, role: 'admin',
      });
      setValues({ name: '', email: '', password: '', confirm: '' });
      if (account.session) router.replace('/home');
      else setError('Your account was created, but no session was returned. Please sign in.');
    } catch {
      // The server remains authoritative if another request wins after our check.
      try {
        if (await adminExists()) {
          setClosed(true);
          return;
        }
      } catch { /* Keep the form retryable if the availability check also fails. */ }
      setError('Unable to create your account. Please check your details and try again.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  // Do not redirect during signup: its auth event can precede the signUp response.
  if (!busy && !closed && (status === 'closed' || status === 'signed-in')) {
    return <Redirect href={status === 'signed-in' ? '/home' : '/'} />;
  }

  return (
    <ThemedView style={styles.page}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <ThemedText type="subtitle" accessibilityRole="header">Create Admin Account</ThemedText>
          {/* TODO(design): first-run states and final brand tokens are pending design. */}
          {closed ? (
            <>
              <ThemedText accessibilityRole="alert">An administrator account has already been created. First-run setup is closed.</ThemedText>
              <Button title="Continue" onPress={() => router.replace('/')} />
            </>
          ) : status === 'loading' ? <ThemedText>Loading…</ThemedText>
            : status === 'error' ? (
              <>
                <ThemedText accessibilityRole="alert">Unable to check account setup. Please try again.</ThemedText>
                <Button title="Try again" onPress={retry} />
              </>
            ) : (
              <>
                {(['name', 'email', 'password', 'confirm'] as const).map((field) => {
                  const label = { name: 'Name', email: 'Email', password: 'Password', confirm: 'Confirm password' }[field];
                  const password = field === 'password' || field === 'confirm';
                  return (
                    <View key={field} style={styles.field}>
                      <ThemedText type="smallBold">{label}</ThemedText>
                      <TextInput
                        accessibilityLabel={label}
                        value={values[field]}
                        editable={!busy}
                        onChangeText={(value) => setValues((previous) => ({ ...previous, [field]: value }))}
                        onBlur={() => setTouched((previous) => ({ ...previous, [field]: true }))}
                        secureTextEntry={password && !visible}
                        autoCapitalize={field === 'name' ? 'words' : 'none'}
                        autoCorrect={false}
                        keyboardType={field === 'email' ? 'email-address' : 'default'}
                        autoComplete={password ? 'new-password' : field === 'email' ? 'email' : 'name'}
                        style={[styles.input, { color: theme.text, borderColor: theme.textSecondary }]}
                      />
                      {touched[field] && errors[field] ? <ThemedText accessibilityRole="alert" type="small">{errors[field]}</ThemedText> : null}
                    </View>
                  );
                })}
                <Button title={visible ? 'HIDE' : 'SHOW'} accessibilityLabel={visible ? 'Hide passwords' : 'Show passwords'} onPress={() => setVisible(!visible)} />
                <ThemedView type="backgroundElement" style={styles.input}>
                  <ThemedText accessibilityLabel="Role: Administrator, locked">🔒 Administrator</ThemedText>
                </ThemedView>
                {error && <ThemedView type="backgroundElement" style={styles.input}><ThemedText accessibilityRole="alert">{error}</ThemedText></ThemedView>}
                <Button title={busy ? 'Creating account…' : 'CREATE ADMIN ACCOUNT'} disabled={!valid || busy} onPress={() => void submit()} />
              </>
            )}
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.four },
  card: { width: '100%', maxWidth: 480, gap: Spacing.three },
  field: { gap: Spacing.two },
  input: { borderWidth: 1, borderRadius: Spacing.one, padding: Spacing.three, minHeight: 48 },
});
