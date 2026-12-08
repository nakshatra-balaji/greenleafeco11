import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LimeGlow } from '@/components/community-ui';
import { ui } from '@/components/farm-dashboard-ui';
import { WgNavBadgesIcon, WgNavHomeIcon, WgNavSettingsIcon } from '@/components/wundergrow-icons';
import { Wundergrow } from '@/constants/theme';

export type FarmTab = 'Home' | 'Badges' | 'Farm settings';

const icons = { Home: WgNavHomeIcon, Badges: WgNavBadgesIcon, 'Farm settings': WgNavSettingsIcon } as const;

export function FarmNavigation({ selected, onSelect, disabled = false, disabledHint }: {
  selected?: FarmTab;
  onSelect?: (tab: FarmTab) => void;
  disabled?: boolean;
  disabledHint?: string;
}) {
  const router = useRouter();
  return <View accessibilityRole="tablist" style={ui.navigation}>
    {(['Home', 'Badges', 'Farm settings'] as const).map(tab => {
      const active = selected === tab;
      const Icon = icons[tab];
      return <Pressable key={tab} accessibilityRole="tab" accessibilityLabel={tab} accessibilityState={{ selected: active, disabled }}
        accessibilityHint={disabledHint} disabled={disabled}
        onPress={() => onSelect ? onSelect(tab) : router.replace({ pathname: '/home', params: { tab } })}
        style={[ui.tab, active && ui.activeTab, disabled && { opacity: 0.55 }]}>
        {active && <LimeGlow style={styles.glow} />}
        <Icon />
        <Text style={[ui.tabLabel, active && ui.activeTabLabel]}>{tab === 'Farm settings' ? 'Settings' : tab}</Text>
      </Pressable>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  // The radial fills the selected tab, as in the Figma bar.
  glow: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: Wundergrow.white },
});

export function FarmSetupNavigation() {
  return <FarmNavigation disabled disabledHint="Finish farm setup to use the dashboard tabs." />;
}
