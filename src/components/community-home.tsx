import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { CommunityHomeView } from '@/components/community-home-view';
import { useAuth } from '@/hooks/use-auth';
import { useCommunityHomeData } from '@/hooks/use-role-home-data';
import { useSignOut } from '@/hooks/use-sign-out';
import { getUnreadNotificationCount } from '@/services/notification-service';

export function CommunityHome() {
  const router = useRouter();
  const { profile } = useAuth();
  const { state, refetch } = useCommunityHomeData();
  const { signingOut, error, signOut } = useSignOut();
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  useFocusEffect(useCallback(() => {
    let active = true;
    getUnreadNotificationCount().then(
      count => { if (active) setUnreadNotifications(count); },
      () => { if (active) setUnreadNotifications(0); },
    );
    return () => { active = false; };
  }, []));

  return (
    <CommunityHomeView
      name={profile?.name ?? ''}
      state={state}
      onRetry={refetch}
      onVerifyBadge={() => router.push('/verify-badge')}
      onOpenFarms={() => router.navigate('/farms')}
      onEditProfile={() => router.push('/community-profile')}
      notifications={{ unreadCount: unreadNotifications, onPress: () => router.push('/notifications') }}
      onFindOpportunities={() => router.navigate('/volunteer')}
      onOpenWallet={() => router.navigate('/wallet')}
      signOut={{ signingOut, error, onSignOut: () => void signOut(), onDeleteAccount: () => router.push('/delete-account') }}
    />
  );
}
