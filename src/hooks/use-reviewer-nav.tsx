import { NavCriteriaAwardIcon, NavHomeIcon } from '@/components/icons';
import type { HomeNavItem } from '@/components/role-home-ui';
import { useTheme } from '@/hooks/use-theme';

/** Figma reviewer navigation: Home and Criteria only; Profile is the app-bar account button. */
export function useReviewerNav(selected: 'Home' | 'Criteria' | 'Profile', actions: {
  onHome?: () => void; onCriteria?: () => void; onProfile?: () => void;
}): HomeNavItem[] {
  const theme = useTheme();
  const color = (_label: string) => theme.reviewerForest;
  return [
    { label: 'Home', icon: <NavHomeIcon color={color('Home')} />, selected: selected === 'Home', onPress: actions.onHome },
    { label: 'Criteria', icon: <NavCriteriaAwardIcon color={color('Criteria')} />, selected: selected === 'Criteria', onPress: actions.onCriteria },
  ];
}
