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

import { FarmSetupHeader } from '@/components/farm-setup-header';
import { AlertTriangleIcon } from '@/components/icons';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { FarmColors } from '@/constants/farm-theme';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { isAppError, mapError } from '@/services/errors';

// What deleting means for each role (api.md §3.2).
const WHAT_HAPPENS: Record<string, string> = {
  community_member:
    'Your profile, your volunteer signups and history, your notifications, and your tokens at every farm are deleted.',
  farm:
    'Your farm is deleted with your account: its profile, products, evidence, badges, and volunteer opportunities. Volunteers signed up for an opportunity that hasn’t ended are told it’s cancelled.',
  reviewer:
    'Any reviews you have in progress go back to the queue. If you’ve finished a review, it’s kept for accountability, so your account can’t be deleted. An administrator can turn off your access instead.',
  admin:
    'If you’ve revoked or expired a badge, that decision is kept for accountability, so your account can’t be deleted. The last administrator can’t delete their account either.',
};

/**
 * Delete your account (api.md §3.2), from each role's account screen. The
 * server checks the password, then deletes the account; the person lands on
 * Landing, which says it's done. Not designed yet; it follows the login
 * screen. TODO(design).
 */
export default function DeleteAccountScreen() {
  const theme = useTheme();
  const router = useRouter();
  const auth = useAuth();
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canDelete = !!password && !deleting;
  const whatHappens = WHAT_HAPPENS[auth.profile?.role ?? ''];

  async function handleDelete() {
    if (!canDelete) return;
    setDeleting(true);
    setPasswordError(null);
    setErrorMessage(null);

    try {
      // Signed out, the routing rules open Landing.
      await auth.deleteAccount(password);
    } catch (error) {
      const appError = isAppError(error) ? error : mapError(error);
      const fieldMessage = appError.fieldErrors?.password;

      if (fieldMessage) {
        setPasswordError(fieldMessage);
      } else {
        setErrorMessage(appError.message);
      }
      setDeleting(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: FarmColors.canvas }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <View style={styles.content}>
            <FarmSetupHeader />
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Back"
              disabled={deleting}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
              style={styles.back}
            >
              <ThemedText style={[Typography.homeSmall, { color: theme.primary }]}>Back</ThemedText>
            </Pressable>
            <ThemedText accessibilityRole="header" style={[styles.title, { color: theme.forest }]}>
              Delete your account
            </ThemedText>
            <ThemedText style={[styles.body, { color: theme.forest }]}>
              This can’t be undone.{whatHappens ? ` ${whatHappens}` : ''}
            </ThemedText>
            <ThemedText style={[styles.body, { color: theme.gray2 }]}>
              Green Leaf’s activity log keeps a record that changes were made, by whom, and when,
              but not your details.
            </ThemedText>
            <TextField
              rounded
              autoComplete="current-password"
              editable={!deleting}
              icon="user-key"
              label="Password"
              onChangeText={(text) => {
                setPassword(text);
                setPasswordError(null);
              }}
              placeholder="Enter your password"
              secureTextEntry
              showPasswordToggle
              textContentType="password"
              validation={passwordError ? { status: 'error', message: passwordError } : { status: 'none' }}
              value={password}
            />
            {errorMessage ? (
              <View
                accessible
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={[styles.error, { backgroundColor: theme.danger }]}
              >
                <AlertTriangleIcon color={theme.white} />
                <ThemedText style={[Typography.homeSmall, { color: theme.white, flex: 1 }]}>
                  {errorMessage}
                </ThemedText>
              </View>
            ) : null}
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Delete my account"
                accessibilityState={{ disabled: !canDelete }}
                disabled={!canDelete}
                onPress={handleDelete}
                style={[styles.button, { backgroundColor: canDelete ? theme.danger : theme.gray5 }]}
              >
                <ThemedText style={[Typography.homeButton, { color: canDelete ? theme.white : theme.gray2 }]}>
                  {deleting ? 'Deleting…' : 'Delete my account'}
                </ThemedText>
              </Pressable>
            </View>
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
    padding: Spacing.four,
  },
  content: {
    width: '100%',
    maxWidth: Sizes.maxAuthWidth,
    gap: 24,
  },
  back: {
    alignSelf: 'flex-start',
    minHeight: 48,
    justifyContent: 'center',
  },
  title: {
    ...Typography.heading4,
  },
  body: {
    ...Typography.homeSmall,
  },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 100,
    padding: 16,
  },
  actions: {
    width: '100%',
    alignItems: 'center',
    paddingTop: Spacing.two,
  },
  button: {
    width: '100%',
    minHeight: 56,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
