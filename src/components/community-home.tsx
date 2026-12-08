import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { CommunityHomeView } from '@/components/community-home-view';
import { useAuth } from '@/hooks/use-auth';
import { useCommunityHomeData } from '@/hooks/use-role-home-data';
import { getUnreadNotificationCount } from '@/services/notification-service';

export function CommunityHome() {
  const router = useRouter();
  const { profile } = useAuth();
  const { state, refetch } = useCommunityHomeData();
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
      onOpenFarms={() => router.navigate('/farms')}
      onOpenVolunteer={() => router.navigate('/volunteer')}
      onOpenWallet={() => router.navigate('/wallet')}
      onOpenSignup={(id) => router.push({ pathname: '/current-opportunity', params: { id } })}
      onOpenProfile={() => router.push('/community-profile')}
      notifications={{ unreadCount: unreadNotifications, onPress: () => router.push('/notifications') }}
    />
  );
}
