import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { AdminCriteriaView, type AdminBadgeTypesState } from '@/components/admin-criteria-view';
import { isAppError } from '@/services/errors';
import { listAllBadgeTypes, setBadgeTypeActive, type AdminBadgeType } from '@/services/badge-service';

export default function AdminCriteriaScreen() {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<AdminBadgeTypesState>({ status: 'loading' });
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listAllBadgeTypes().then(
      badgeTypes => { if (active) setState({ status: 'ready', badgeTypes }); },
      error => { if (active) setState({ status: 'error', message: isAppError(error) ? error.message : 'Badge types could not be loaded.' }); },
    );
    return () => { active = false; };
  }, [attempt]);

  const toggle = useCallback(async (badgeType: AdminBadgeType) => {
    setBusyId(badgeType.id);
    try {
      const updated = await setBadgeTypeActive(badgeType.id, !badgeType.active);
      setState(current => current.status === 'ready' ? {
        status: 'ready', badgeTypes: current.badgeTypes.map(item => item.id === updated.id ? updated : item),
      } : current);
    } catch (error) {
      setState({ status: 'error', message: isAppError(error) ? error.message : 'The badge type could not be updated.' });
    } finally {
      setBusyId(null);
    }
  }, []);

  return <AdminCriteriaView
    state={state}
    busyId={busyId}
    onRetry={() => { setState({ status: 'loading' }); setAttempt(value => value + 1); }}
    onAdd={() => router.push('/badge-type')}
    onEdit={id => router.push({ pathname: '/badge-type', params: { id } })}
    onToggle={type => void toggle(type)}
    onHome={() => router.replace('/home')}
    onAuditLog={() => router.replace('/audit')}
  />;
}
