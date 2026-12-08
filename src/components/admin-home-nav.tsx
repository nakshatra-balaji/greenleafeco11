import { NavCriteriaBadgeIcon, NavMoreIcon, NavUsersIcon } from '@/components/icons';
import type { HomeNavItem } from '@/components/role-home-ui';
import { WgNavHomeIcon, WgNavLogIcon } from '@/components/wundergrow-icons';

// The guide's admin nav has Home, Users, Criteria, and Log. More stays as a fifth
// tab because it holds Sign out and Delete account (no frame; NavMoreIcon isn't in the guide).
export function adminHomeNav({ onHome, onUsers, onCriteria, onAuditLog, onMore, selected = 'Home' }: {
  selected?: 'Home' | 'Users' | 'Criteria' | 'Audit log' | 'More';
  onHome?: () => void;
  onUsers?: () => void;
  onCriteria?: () => void;
  onAuditLog?: () => void;
  onMore?: () => void;
}): HomeNavItem[] {
  return [
    { label: 'Home', icon: <WgNavHomeIcon />, selected: selected === 'Home', onPress: onHome },
    { label: 'Users', icon: <NavUsersIcon />, selected: selected === 'Users', onPress: onUsers },
    { label: 'Criteria', icon: <NavCriteriaBadgeIcon />, selected: selected === 'Criteria', onPress: onCriteria },
    { label: 'Log', icon: <WgNavLogIcon />, selected: selected === 'Audit log', onPress: onAuditLog },
    { label: 'More', icon: <NavMoreIcon />, selected: selected === 'More', onPress: onMore },
  ];
}
