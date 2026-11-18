import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { AdminFarmBadgesView } from '@/components/admin-farm-badges-view';
import { useAdminFarmBadges } from '@/hooks/use-admin-farm-badges';
import { expireBadge, revokeBadge } from '@/services/admin-service';
import { badgeActionNotice } from '@/utils/admin-farm-badges';

// A farm's badges, opened from its account's ••• menu on the Users tab (admin
// and volunteering plan entry 9.2): expire one early or revoke it, with a
// reason, and see each badge's history. `farm` is the farm's ID; `name` is
// what the Users tab showed, for the title.
export default function AdminFarmBadgesScreen() {
  const router = useRouter();
  const { farm, name } = useLocalSearchParams<{ farm?: string; name?: string }>();
  const { state, reload } = useAdminFarmBadges(typeof farm === 'string' ? farm : '');
  const [notice, setNotice] = useState<string | null>(null);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/users'));

  return (
    <AdminFarmBadgesView
      farmName={typeof name === 'string' && name.trim() ? name : 'Farm'}
      state={state}
      notice={notice}
      onDismissNotice={() => setNotice(null)}
      onRetry={reload}
      onAction={async (badge, action, reason) => {
        if (action === 'expire') await expireBadge(badge.publicId, reason);
        else await revokeBadge(badge.publicId, reason);
        setNotice(badgeActionNotice(action, badge));
        reload();
      }}
      onBack={back}
      onHome={() => router.replace('/home')}
      onCriteria={() => router.replace('/criteria')}
      onAuditLog={() => router.replace('/audit')}
      onMore={() => router.replace('/admin-more')}
    />
  );
}
