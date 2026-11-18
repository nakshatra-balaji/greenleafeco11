import { NavAuditIcon, NavCriteriaBadgeIcon, NavHomeIcon, NavMoreIcon, NavUsersIcon } from '@/components/icons';
import type { HomeNavItem } from '@/components/role-home-ui';

export function adminHomeNav({ onHome, onUsers, onCriteria, onAuditLog, onMore, selected = 'Home' }: {
  selected?: 'Home' | 'Users' | 'Criteria' | 'Audit log' | 'More';
  onHome?: () => void;
  onUsers?: () => void;
  onCriteria?: () => void;
  onAuditLog?: () => void;
  onMore?: () => void;
}): HomeNavItem[] {
  return [
    { label: 'Home', icon: <NavHomeIcon />, selected: selected === 'Home', onPress: onHome },
    { label: 'Users', icon: <NavUsersIcon />, selected: selected === 'Users', onPress: onUsers },
    { label: 'Criteria', icon: <NavCriteriaBadgeIcon />, selected: selected === 'Criteria', onPress: onCriteria },
    { label: 'Audit log', icon: <NavAuditIcon />, selected: selected === 'Audit log', onPress: onAuditLog },
    { label: 'More', icon: <NavMoreIcon />, selected: selected === 'More', onPress: onMore },
  ];
}
