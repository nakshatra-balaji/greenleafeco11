// The member's Profile, opened from the home's profile icon (laid out like the
// Figma reviewer Profile): the name, which they can change, the email, Sign
// out, and Delete account.

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  CommunityButton,
  CommunityCard,
  CommunitySection,
  CommunityShell,
  CommunityTextLink,
  communityNav,
} from '@/components/community-ui';
import { ErrorBanner } from '@/components/error-banner';
import { Field } from '@/components/farm-dashboard-ui';
import { CommunityColors, CommunityLayout, CommunityType } from '@/constants/community-theme';
import { useAuth } from '@/hooks/use-auth';
import { useSignOut } from '@/hooks/use-sign-out';
import { isAppError, mapError } from '@/services/errors';
import { updateMyName } from '@/services/profile-service';
import { nameError } from '@/utils/account-validation';

export default function CommunityProfileScreen() {
  const router = useRouter();
  const { profile, session, setProfile } = useAuth();
  const { signingOut, error: signOutError, signOut } = useSignOut();
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = draft ?? profile?.name ?? '';
  const validationError = draft === null ? undefined : nameError(name);
  const canSave = !!profile && name.trim() !== profile.name && !validationError && !saving && !signingOut;
  const home = () => router.dismissTo('/home');

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await updateMyName(name);
      setProfile(updated);
      setDraft(null);
      setSaved(true);
    } catch (caught) {
      setError((isAppError(caught) ? caught : mapError(caught)).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <CommunityShell
      detail
      caption="Your account"
      title="Profile"
      onBack={home}
      backAccessibilityLabel="Back to home"
      keyboardShouldPersistTaps="handled"
      nav={communityNav(null, {
        onHome: home,
        onFarms: () => router.navigate('/farms'),
        onVolunteer: () => router.navigate('/volunteer'),
        onWallet: () => router.navigate('/wallet'),
      })}
    >
      <CommunitySection title="Account details">
        <CommunityCard style={styles.card}>
          <Field
            label="Name"
            value={name}
            editable={!!profile && !saving}
            error={validationError}
            onChangeText={(value) => {
              setDraft(value);
              setSaved(false);
              setError(null);
            }}
          />
          <View style={styles.field}>
            <Text style={[CommunityType.caption, styles.label]}>Email address</Text>
            <Text selectable style={[CommunityType.body, styles.value]}>{session?.user.email ?? 'Unavailable'}</Text>
          </View>
        </CommunityCard>
        {error && <ErrorBanner message={error} />}
        {/* Save appears once the name changes, so an unchanged page shows only Sign out. */}
        {(draft !== null || saving) && (
          <CommunityButton label={saving ? 'Saving…' : 'Save'} onPress={canSave ? () => void save() : undefined} />
        )}
        {saved && (
          <Text accessibilityLiveRegion="polite" style={[CommunityType.body, styles.value]}>Your name is saved.</Text>
        )}
      </CommunitySection>
      <View style={styles.account}>
        <CommunityButton label={signingOut ? 'Signing out…' : 'Sign out'} onPress={signingOut ? undefined : () => void signOut()} />
        {signOutError && <ErrorBanner message={signOutError} />}
        {!signingOut && <CommunityTextLink label="Delete account" onPress={() => router.push('/delete-account')} />}
      </View>
    </CommunityShell>
  );
}

const styles = StyleSheet.create({
  card: { gap: CommunityLayout.messagePadding },
  field: { gap: CommunityLayout.listGap },
  label: { color: CommunityColors.darkGray },
  value: { color: CommunityColors.forest },
  account: { gap: CommunityLayout.listGap },
});
