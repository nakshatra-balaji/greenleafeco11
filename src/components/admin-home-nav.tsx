import { NavAuditIcon, NavCriteriaBadgeIcon, NavHomeIcon, NavMoreIcon, NavUsersIcon } from '@/components/icons';
import type { HomeNavItem } from '@/components/role-home-ui';

export function adminHomeNav({ onHome, onCriteria, onAuditLog, selected = 'Home' }: {
  selected?: 'Home' | 'Criteria';
  onHome?: () => void;
  onCriteria?: () => void;
  onAuditLog?: () => void;
}): HomeNavItem[] {
  return [
    { label: 'Home', icon: <NavHomeIcon />, selected: selected === 'Home', onPress: onHome },
    { label: 'Users', icon: <NavUsersIcon /> },
    { label: 'Criteria', icon: <NavCriteriaBadgeIcon />, selected: selected === 'Criteria', onPress: onCriteria },
    { label: 'Audit log', icon: <NavAuditIcon />, onPress: onAuditLog },
    { label: 'More', icon: <NavMoreIcon /> },
  ];
}
