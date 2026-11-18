import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';

import { AdminBadgeTypeEditor } from '@/components/admin-badge-type-editor';
import { isAppError } from '@/services/errors';
import { listAllBadgeTypes, saveBadgeType, type AdminBadgeType, type BadgeTypeInput } from '@/services/badge-service';

type Draft = BadgeTypeInput & { durationText: string };
const emptyDraft: Draft = { name: '', description: '', icon: 'soil', durationMonths: 12, durationText: '12' };

function draftFor(type: AdminBadgeType): Draft {
  return { name: type.name, description: type.description ?? '', icon: type.icon, durationMonths: type.durationMonths, durationText: String(type.durationMonths) };
}

export default function AdminBadgeTypeScreen() {
  const router = useRouter();
  const { id, from } = useLocalSearchParams<{ id?: string; from?: string }>();
  const openedFromManagement = from === 'badge-types';
  const goBack = () => router.dismissTo(openedFromManagement ? '/badge-types' : '/criteria');
  const navigation = {
    onBack: goBack,
    backLabel: openedFromManagement ? 'Back to Badge types' : 'Back to Criteria',
    onCriteria: () => router.dismissTo('/criteria'),
    onHome: () => router.dismissTo('/home'),
    onAuditLog: () => router.replace('/audit'),
    onUsers: () => router.replace('/users'),
    onMore: () => router.replace('/admin-more'),
  };
  const [original, setOriginal] = useState<AdminBadgeType | null>(null);
  const [value, setValue] = useState<Draft>(emptyDraft);
  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [confirmDuration, setConfirmDuration] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    listAllBadgeTypes().then(types => {
      if (!active) return;
      const type = types.find(item => item.id === id);
      if (!type) {
        setError('This badge type could not be found.');
      } else {
        setOriginal(type);
        setValue(draftFor(type));
      }
      setLoading(false);
    }, failure => {
      if (active) {
        setError(isAppError(failure) ? failure.message : 'This badge type could not be loaded.');
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, [id]);

  const normalized = useMemo(() => ({ ...value, durationMonths: Number(value.durationText) }), [value]);

  async function persist() {
    setSaving(true);
    setError(null);
    setFieldErrors({});
    try {
      await saveBadgeType(normalized, original?.id);
      goBack();
    } catch (failure) {
      if (isAppError(failure)) {
        setError(failure.message);
        setFieldErrors(failure.fieldErrors ?? {});
      } else {
        setError('The badge type could not be saved.');
      }
    } finally {
      setSaving(false);
    }
  }

  function requestSave() {
    if (original && Number(value.durationText) !== original.durationMonths) {
      setConfirmDuration(true);
      return;
    }
    void persist();
  }

  if (loading) {
    return <AdminBadgeTypeEditor value={value} existing saving error={null} fieldErrors={{}} confirmDuration={false}
      onChange={setValue} onSave={() => {}} onConfirmDuration={() => {}} onCancelDuration={() => {}} {...navigation} />;
  }

  return <AdminBadgeTypeEditor
    value={value}
    existing={!!id}
    saving={saving}
    error={error}
    fieldErrors={fieldErrors}
    confirmDuration={confirmDuration}
    onChange={next => { setValue(next); setConfirmDuration(false); }}
    onSave={id && !original ? undefined : requestSave}
    onConfirmDuration={() => void persist()}
    onCancelDuration={() => setConfirmDuration(false)}
    {...navigation}
  />;
}
