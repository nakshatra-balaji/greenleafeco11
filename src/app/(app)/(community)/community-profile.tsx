import { useRouter } from 'expo-router';
import { useState } from 'react';

import { ErrorBanner } from '@/components/error-banner';
import { Card, Field } from '@/components/farm-dashboard-ui';
import { HomeActionButton, HomeShell } from '@/components/role-home-ui';
import { useAuth } from '@/hooks/use-auth';
import { isAppError, mapError } from '@/services/errors';
import { updateMyName } from '@/services/profile-service';
import { nameError } from '@/utils/account-validation';

export default function CommunityProfileScreen() {
  const router = useRouter();
  const { profile, setProfile } = useAuth();
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = draft ?? profile?.name ?? '';
  const validationError = draft === null ? undefined : nameError(name);
  const canSave = !!profile && name.trim() !== profile.name && !validationError && !saving;

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await updateMyName(name);
      setProfile(updated);
      router.dismissTo('/home');
    } catch (caught) {
      setError((isAppError(caught) ? caught : mapError(caught)).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <HomeShell variant="community" name="" pageTitle="Edit profile" nav={[]} keyboardShouldPersistTaps="handled">
      <Card title="Account details">
        <Field
          label="Name"
          value={name}
          editable={!!profile && !saving}
          error={validationError}
          onChangeText={(value) => {
            setDraft(value);
            setError(null);
          }}
        />
      </Card>
      {error && <ErrorBanner message={error} />}
      <HomeActionButton
        variant="community"
        label={saving ? 'Saving…' : 'Save'}
        onPress={canSave ? () => void save() : undefined}
      />
      <HomeActionButton
        variant="community"
        label="Cancel"
        tone="secondary"
        onPress={saving ? undefined : () => router.dismissTo('/home')}
      />
    </HomeShell>
  );
}
