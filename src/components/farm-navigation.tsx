import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { PracticeIcon } from '@/components/practice-icon';
import { ui } from '@/components/farm-dashboard-ui';
import { Colors } from '@/constants/theme';

export type FarmTab = 'Home' | 'Badges' | 'Farm settings';

export function FarmNavigation({ selected, onSelect }: { selected: FarmTab; onSelect?: (tab: FarmTab) => void }) {
  const router = useRouter();
  return <View accessibilityRole="tablist" style={ui.navigation}>
    {(['Home', 'Badges', 'Farm settings'] as const).map(tab => {
      const active = selected === tab;
      return <Pressable key={tab} accessibilityRole="tab" accessibilityLabel={tab} accessibilityState={{ selected: active }}
        onPress={() => onSelect ? onSelect(tab) : router.replace({ pathname: '/home', params: { tab } })}
        style={[ui.tab, active && ui.activeTab]}>
        <PracticeIcon size={20} name={tab === 'Home' ? 'home' : tab === 'Badges' ? 'badge' : 'settings'} color={active ? Colors.light.accent : Colors.light.forest} />
        <Text style={[ui.muted, active && ui.activeTabLabel]}>{tab === 'Farm settings' ? 'Settings' : tab}</Text>
      </Pressable>;
    })}
  </View>;
}
