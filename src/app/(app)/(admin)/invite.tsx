import * as Clipboard from 'expo-clipboard';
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

import { Button } from '@/components/button';
import { ErrorBanner } from '@/components/error-banner';
import { CheckCircleFilledIcon } from '@/components/icons';
import { TextField, type FieldValidation } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { isAppError, mapError } from '@/services/errors';
import {
  sendInvitation,
  type InvitationDelivery,
  type InvitationResult,
  type InvitationRole,
} from '@/services/invitation-service';
import { emailError, nameError } from '@/utils/account-validation';

type InviteField = 'email' | 'name';

const ROLE_OPTIONS: { value: InvitationRole; label: string }[] = [
  { value: 'reviewer', label: 'Reviewer' },
  { value: 'admin', label: 'Admin' },
];

/**
 * Invite User (Flow 14, api.md §6.10), shown as a modal over Home. SEND INVITE
 * has the server email the invitation, and "Invite Sent!" confirms who it went
 * to. CREATE INVITE LINK instead shows the link for the administrator to copy
 * and send privately, for addresses the project can't email yet
 * (docs/dependencies.md).
 */
export default function InviteUserScreen() {
  const theme = useTheme();
  const router = useRouter();

  const [fields, setFields] = useState({ email: '', name: '' });
  // A field shows its error only after the person has left it, so the form never opens in an error state.
  const [touched, setTouched] = useState<Partial<Record<InviteField, boolean>>>({});
  const [role, setRole] = useState<InvitationRole | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Who the invitation is for, and how it was delivered, once it's done. A
  // link signs in whoever opens it: show it, never log it.
  const [sent, setSent] = useState<{ email: string; result: InvitationResult } | null>(null);
  const [copied, setCopied] = useState(false);

  // The invitee's name and email use the account forms' rules.
  const fieldErrors: Record<InviteField, string | undefined> = {
    email: emailError(fields.email),
    name: nameError(fields.name),
  };
  const formValid = !fieldErrors.email && !fieldErrors.name && role !== null;

  function validationFor(field: InviteField): FieldValidation {
    const message = fieldErrors[field];

    if (message && touched[field]) {
      return { status: 'error', message };
    }

    return message ? { status: 'none' } : { status: 'success' };
  }

  function close() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/home');
    }
  }

  async function handleSend(delivery: InvitationDelivery) {
    if (!formValid || !role || loading) {
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const email = fields.email.trim();
      const result = await sendInvitation({ email, name: fields.name.trim(), role, delivery });
      setSent({ email, result });
    } catch (error) {
      const appError = isAppError(error) ? error : mapError(error);
      setErrorMessage(appError.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy(link: string) {
    await Clipboard.setStringAsync(link);
    setCopied(true);
  }

  return (
    <View style={[styles.backdrop, { backgroundColor: theme.backdrop }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View
            accessibilityViewIsModal
            style={[styles.card, { backgroundColor: theme.white }]}
          >
            {sent ? (
              <View style={styles.sent}>
                <View style={[styles.sentIcon, { backgroundColor: theme.primaryTint }]}>
                  <CheckCircleFilledIcon />
                </View>
                {sent.result.delivery === 'email' ? (
                  <>
                    <ThemedText accessibilityRole="header" style={[styles.title, styles.center, { color: theme.black }]}>
                      Invite Sent!
                    </ThemedText>
                    <ThemedText style={[styles.body, styles.center, { color: theme.gray3 }]}>
                      An invitation has been sent to {sent.email}
                    </ThemedText>
                  </>
                ) : (
                  <>
                    {/* TODO(design): the link option isn't designed. */}
                    <ThemedText accessibilityRole="header" style={[styles.title, styles.center, { color: theme.black }]}>
                      Invite Link Ready
                    </ThemedText>
                    <ThemedText style={[styles.body, styles.center, { color: theme.gray3 }]}>
                      An invitation is ready for {sent.email}.
                    </ThemedText>
                    <View style={[styles.linkBox, { backgroundColor: theme.chipBackground }]}>
                      <ThemedText style={[styles.bodyBold, { color: theme.gray1 }]}>
                        Copy this link and send it to them privately. It works once, for 24 hours.
                      </ThemedText>
                      <ThemedText selectable style={[styles.link, { color: theme.gray1 }]}>
                        {sent.result.inviteLink}
                      </ThemedText>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          if (sent.result.delivery === 'link') {
                            void handleCopy(sent.result.inviteLink);
                          }
                        }}
                      >
                        <ThemedText style={[styles.bodyBold, { color: theme.primary }]}>
                          {copied ? 'Copied!' : 'Copy link'}
                        </ThemedText>
                      </Pressable>
                    </View>
                  </>
                )}
                <ThemedText style={[styles.helper, styles.center, { color: theme.gray3 }]}>
                  They will appear as Invited until they accept.
                </ThemedText>
                <Button label="DONE" onPress={close} />
              </View>
            ) : (
              <>
                <View style={styles.header}>
                  <ThemedText accessibilityRole="header" style={[styles.title, { color: theme.black }]}>
                    Invite User
                  </ThemedText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                    hitSlop={Spacing.two}
                    onPress={close}
                    style={[styles.close, { backgroundColor: theme.gray5 }]}
                  >
                    <ThemedText style={[styles.bodyBold, { color: theme.gray2 }]}>✕</ThemedText>
                  </Pressable>
                </View>
                <View style={[styles.divider, { backgroundColor: theme.borderSubtle }]} />
                <TextField
                  autoComplete="email"
                  editable={!loading}
                  icon="mail"
                  keyboardType="email-address"
                  label="Email Address"
                  onBlur={() => setTouched((current) => ({ ...current, email: true }))}
                  onChangeText={(text) => setFields((current) => ({ ...current, email: text }))}
                  placeholder="Enter email address"
                  textContentType="emailAddress"
                  validation={validationFor('email')}
                  value={fields.email}
                />
                {/* TODO(design): not in the prototype; the profile is created when the invitation is sent, so it needs a name (auth-implementation-plan.md 4.7). */}
                <TextField
                  autoCapitalize="words"
                  editable={!loading}
                  icon="user"
                  label="Full Name"
                  onBlur={() => setTouched((current) => ({ ...current, name: true }))}
                  onChangeText={(text) => setFields((current) => ({ ...current, name: text }))}
                  placeholder="Enter their name"
                  textContentType="name"
                  validation={validationFor('name')}
                  value={fields.name}
                />
                <View style={styles.field}>
                  <ThemedText style={[styles.bodyBold, { color: theme.gray2 }]}>Role</ThemedText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Role: ${role ? ROLE_OPTIONS.find((option) => option.value === role)?.label : 'not selected'}`}
                    accessibilityState={{ expanded: menuOpen }}
                    disabled={loading}
                    onPress={() => setMenuOpen((open) => !open)}
                    style={[
                      styles.select,
                      { borderColor: menuOpen ? theme.primary : theme.gray4, backgroundColor: theme.white },
                    ]}
                  >
                    <ThemedText style={[styles.body, { color: role ? theme.gray1 : theme.gray3 }]}>
                      {role ? ROLE_OPTIONS.find((option) => option.value === role)?.label : 'Select role'}
                    </ThemedText>
                    <ThemedText style={[styles.body, { color: theme.gray2 }]}>{menuOpen ? '▴' : '▾'}</ThemedText>
                  </Pressable>
                  {menuOpen ? (
                    <View style={[styles.menu, { borderColor: theme.gray4, backgroundColor: theme.white }]}>
                      {ROLE_OPTIONS.map((option) => {
                        const selected = option.value === role;
                        return (
                          <Pressable
                            key={option.value}
                            accessibilityRole="menuitem"
                            accessibilityState={{ selected }}
                            onPress={() => {
                              setRole(option.value);
                              setMenuOpen(false);
                            }}
                            style={[styles.option, selected && { backgroundColor: theme.primary }]}
                          >
                            <ThemedText style={[styles.body, { color: selected ? theme.white : theme.gray1 }]}>
                              {option.label}
                            </ThemedText>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
                <ThemedText style={[styles.helper, { color: theme.gray3 }]}>
                  Only Reviewer and Admin roles can be invited
                </ThemedText>
                {loading ? (
                  <ThemedText style={[styles.body, { color: theme.gray3 }]}>Loading…</ThemedText>
                ) : null}
                {errorMessage ? <ErrorBanner message={errorMessage} /> : null}
                <Button
                  disabled={!formValid || loading}
                  label="SEND INVITE"
                  onPress={() => void handleSend('email')}
                />
                {/* TODO(design): the link option isn't in the prototype. */}
                <Button
                  disabled={!formValid || loading}
                  label="CREATE INVITE LINK"
                  onPress={() => void handleSend('link')}
                  variant="outline"
                />
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  card: {
    width: '100%',
    maxWidth: Sizes.maxAuthWidth,
    gap: Spacing.three,
    padding: Spacing.four,
    borderRadius: Radii.card,
    boxShadow: '0px 4px 24px rgba(9, 44, 76, 0.4)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  close: {
    width: 28,
    height: 28,
    borderRadius: Radii.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 1,
  },
  title: {
    ...Typography.heading5,
  },
  center: {
    textAlign: 'center',
  },
  body: {
    ...Typography.bodySmall,
  },
  bodyBold: {
    ...Typography.bodySmallBold,
  },
  helper: {
    ...Typography.bodySmall,
    fontStyle: 'italic',
  },
  field: {
    gap: Spacing.fieldGap,
  },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: Sizes.inputHeight,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: Radii.control,
  },
  menu: {
    borderWidth: 1,
    borderRadius: Radii.control,
    overflow: 'hidden',
  },
  option: {
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  sent: {
    gap: Spacing.three,
  },
  linkBox: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radii.callout,
  },
  link: {
    ...Typography.bodySmall,
    fontSize: 12,
  },
  sentIcon: {
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: Radii.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
