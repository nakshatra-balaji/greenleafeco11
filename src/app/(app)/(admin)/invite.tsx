import * as Clipboard from 'expo-clipboard';
// TODO(design): the guide has no tints or info color; status fills use the nearest token (light mist, warning, error, leaf).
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

import { ErrorBanner } from '@/components/error-banner';
import { CheckCircleFilledIcon } from '@/components/icons';
import { HomeActionButton } from '@/components/role-home-ui';
import { TextField, type FieldValidation } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Sizes, Spacing, Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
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
    <View style={[styles.backdrop, { backgroundColor: Wundergrow.backdrop }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View
            accessibilityViewIsModal
            style={[styles.card, { backgroundColor: Wundergrow.white }]}
          >
            {sent ? (
              <View style={styles.sent}>
                <View style={[styles.sentIcon, { backgroundColor: Wundergrow.lightMist }]}>
                  <CheckCircleFilledIcon />
                </View>
                {sent.result.delivery === 'email' ? (
                  <>
                    <ThemedText accessibilityRole="header" style={[styles.title, styles.center, { color: Wundergrow.forest }]}>
                      Invite Sent!
                    </ThemedText>
                    <ThemedText style={[styles.body, styles.center, { color: Wundergrow.darkGray }]}>
                      An invitation has been sent to {sent.email}
                    </ThemedText>
                  </>
                ) : (
                  <>
                    {/* TODO(design): the link option isn't designed. */}
                    <ThemedText accessibilityRole="header" style={[styles.title, styles.center, { color: Wundergrow.forest }]}>
                      Invite Link Ready
                    </ThemedText>
                    <ThemedText style={[styles.body, styles.center, { color: Wundergrow.darkGray }]}>
                      An invitation is ready for {sent.email}.
                    </ThemedText>
                    <View style={[styles.linkBox, { backgroundColor: Wundergrow.lightMist }]}>
                      <ThemedText style={[styles.bodyBold, { color: Wundergrow.forest }]}>
                        Copy this link and send it to them privately. It works once, for 24 hours.
                      </ThemedText>
                      <ThemedText selectable style={[styles.link, { color: Wundergrow.forest }]}>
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
                        <ThemedText style={[styles.bodyBold, { color: Wundergrow.leaf }]}>
                          {copied ? 'Copied!' : 'Copy link'}
                        </ThemedText>
                      </Pressable>
                    </View>
                  </>
                )}
                <ThemedText style={[styles.helper, styles.center, { color: Wundergrow.darkGray }]}>
                  They will appear as Invited until they accept.
                </ThemedText>
                <HomeActionButton variant="staff" label="DONE" onPress={close} />
              </View>
            ) : (
              <>
                <View style={styles.header}>
                  <ThemedText accessibilityRole="header" style={[styles.title, { color: Wundergrow.forest }]}>
                    Invite User
                  </ThemedText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                    hitSlop={Spacing.two}
                    onPress={close}
                    style={[styles.close, { backgroundColor: Wundergrow.lightMist }]}
                  >
                    <ThemedText style={[styles.bodyBold, { color: Wundergrow.darkGray }]}>✕</ThemedText>
                  </Pressable>
                </View>
                <View style={[styles.divider, { backgroundColor: Wundergrow.forest }]} />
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
                  wundergrow="small"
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
                  wundergrow="small"
                />
                <View style={styles.field}>
                  <ThemedText style={[styles.label, { color: Wundergrow.darkGray }]}>Role</ThemedText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Role: ${role ? ROLE_OPTIONS.find((option) => option.value === role)?.label : 'not selected'}`}
                    accessibilityState={{ expanded: menuOpen }}
                    disabled={loading}
                    onPress={() => setMenuOpen((open) => !open)}
                    style={[
                      styles.select,
                      { borderColor: menuOpen ? Wundergrow.leaf : Wundergrow.mist, backgroundColor: Wundergrow.white },
                    ]}
                  >
                    <ThemedText style={[styles.body, { color: role ? Wundergrow.forest : Wundergrow.darkGray }]}>
                      {role ? ROLE_OPTIONS.find((option) => option.value === role)?.label : 'Select role'}
                    </ThemedText>
                    <ThemedText style={[styles.body, { color: Wundergrow.darkGray }]}>{menuOpen ? '▴' : '▾'}</ThemedText>
                  </Pressable>
                  {menuOpen ? (
                    <View style={[styles.menu, { borderColor: Wundergrow.mist, backgroundColor: Wundergrow.white }]}>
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
                            style={[styles.option, selected && { backgroundColor: Wundergrow.leaf }]}
                          >
                            <ThemedText style={[styles.body, { color: selected ? Wundergrow.white : Wundergrow.forest }]}>
                              {option.label}
                            </ThemedText>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
                <ThemedText style={[styles.helper, { color: Wundergrow.darkGray }]}>
                  Only Reviewer and Admin roles can be invited
                </ThemedText>
                {loading ? (
                  <ThemedText style={[styles.body, { color: Wundergrow.darkGray }]}>Loading…</ThemedText>
                ) : null}
                {errorMessage ? <ErrorBanner message={errorMessage} /> : null}
                <HomeActionButton
                  variant="staff"
                  label="SEND INVITE"
                  onPress={!formValid || loading ? undefined : () => void handleSend('email')}
                />
                {/* TODO(design): the link option isn't in the prototype. */}
                <HomeActionButton
                  variant="staff"
                  tone="secondary"
                  label="CREATE INVITE LINK"
                  onPress={!formValid || loading ? undefined : () => void handleSend('link')}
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
    borderRadius: WundergrowLayout.cardRadius,
    borderWidth: 1,
    borderColor: Wundergrow.mist,
    boxShadow: `0px 6px 20px ${Wundergrow.navShadow}`,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  close: {
    width: 28,
    height: 28,
    borderRadius: WundergrowLayout.controlRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 1,
  },
  title: {
    ...WundergrowType.body,
  },
  center: {
    textAlign: 'center',
  },
  body: {
    ...WundergrowType.small,
  },
  bodyBold: {
    ...WundergrowType.smallStrong,
  },
  helper: {
    ...WundergrowType.caption,
  },
  label: {
    ...WundergrowType.caption,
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
    borderRadius: WundergrowLayout.controlRadius,
  },
  menu: {
    borderWidth: 1,
    borderRadius: WundergrowLayout.controlRadius,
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
    borderRadius: WundergrowLayout.cardRadius,
  },
  link: {
    ...WundergrowType.small,
    fontSize: 12,
  },
  sentIcon: {
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: WundergrowLayout.controlRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
