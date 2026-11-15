import { NavCriteriaAwardIcon, NavHomeIcon, NavProfileIcon } from '@/components/icons';
import type { HomeNavItem } from '@/components/role-home-ui';
import { useTheme } from '@/hooks/use-theme';

/** One navigation treatment for every reviewer tab. */
export function useReviewerNav(selected: 'Home' | 'Criteria' | 'Profile', actions: {
  onHome?: () => void; onCriteria?: () => void; onProfile?: () => void;
}): HomeNavItem[] {
  const theme = useTheme();
  const color = (label: string) => label === selected ? theme.accent : theme.gray2;
  return [
    { label: 'Home', icon: <NavHomeIcon color={color('Home')} />, selected: selected === 'Home', onPress: actions.onHome },
    { label: 'Criteria', icon: <NavCriteriaAwardIcon color={color('Criteria')} />, selected: selected === 'Criteria', onPress: actions.onCriteria },
    { label: 'Profile', icon: <NavProfileIcon color={color('Profile')} />, selected: selected === 'Profile', onPress: actions.onProfile },
  ];
}
