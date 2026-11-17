import { NavAuditIcon, NavCriteriaBadgeIcon, NavHomeIcon, NavMoreIcon, NavUsersIcon } from '@/components/icons';
import type { HomeNavItem } from '@/components/role-home-ui';

export function adminHomeNav({ onHome, onCriteria, onAuditLog }: {
  onHome?: () => void;
  onCriteria?: () => void;
  onAuditLog?: () => void;
}): HomeNavItem[] {
  return [
    { label: 'Home', icon: <NavHomeIcon />, selected: true, onPress: onHome },
    { label: 'Users', icon: <NavUsersIcon /> },
    { label: 'Criteria', icon: <NavCriteriaBadgeIcon />, onPress: onCriteria },
    { label: 'Audit log', icon: <NavAuditIcon />, onPress: onAuditLog },
    { label: 'More', icon: <NavMoreIcon /> },
  ];
}
