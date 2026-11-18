import { useRouter } from 'expo-router';

import { AdminAuditLogView } from '@/components/admin-audit-log-view';
import { useAuditLog } from '@/hooks/use-audit-log';

export default function AdminAuditLogScreen() {
  const router = useRouter();
  const { filters, state, setType, setRange, setQuery, retry, loadMore } = useAuditLog();

  return (
    <AdminAuditLogView
      filters={filters}
      state={state}
      onTypeChange={setType}
      onRangeChange={setRange}
      onQueryChange={setQuery}
      onRetry={retry}
      onLoadMore={loadMore}
      onOpenEvent={(id) => router.push({ pathname: '/audit-event', params: { id } })}
      onHome={() => router.replace('/home')}
      onCriteria={() => router.replace('/criteria')}
      onUsers={() => router.replace('/users')}
      onMore={() => router.replace('/admin-more')}
    />
  );
}
