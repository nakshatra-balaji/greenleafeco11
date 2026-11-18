import { useLocalSearchParams, useRouter } from 'expo-router';

import { AdminAuditEventView } from '@/components/admin-audit-event-view';
import { useAuditEvent } from '@/hooks/use-audit-log';

export default function AdminAuditEventScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state, retry } = useAuditEvent(typeof id === 'string' ? id : undefined);

  return (
    <AdminAuditEventView
      state={state}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/audit'))}
      onRetry={retry}
      onHome={() => router.replace('/home')}
      onCriteria={() => router.replace('/criteria')}
      onUsers={() => router.replace('/users')}
      onMore={() => router.replace('/admin-more')}
    />
  );
}
