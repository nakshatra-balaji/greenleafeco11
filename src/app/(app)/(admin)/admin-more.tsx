// The administrator's More tab: a short menu (admin volunteering plan,
// Navigation, decided 2026-11-15). Sign out moved here from the end of the
// admin home; Farms joins it with entry 3.2 and Reviews in progress later.
// No Figma frame yet.

import { useRouter } from 'expo-router';

import { adminHomeNav } from '@/components/admin-home-nav';
import { ErrorBanner } from '@/components/error-banner';
import { HomeActionButton, HomeShell, HomeTextLink } from '@/components/role-home-ui';
import { useSignOut } from '@/hooks/use-sign-out';

export default function AdminMoreScreen() {
  const router = useRouter();
  const { signingOut, error, signOut } = useSignOut();
  const nav = adminHomeNav({
    selected: 'More',
    onHome: () => router.dismissTo('/home'),
    onUsers: () => router.replace('/users'),
    onCriteria: () => router.replace('/criteria'),
    onAuditLog: () => router.replace('/audit'),
  });

  return (
    <HomeShell variant="staff" name="" pageCaption="Administration" pageTitle="More" nav={nav} fixedHeader>
      <HomeActionButton variant="staff" tone="secondary" label={signingOut ? 'Signing out…' : 'Sign out'} onPress={signingOut ? undefined : () => void signOut()} />
      {error && <ErrorBanner message={error} />}
      <HomeTextLink variant="staff" label="Delete account" onPress={signingOut ? undefined : () => router.push('/delete-account')} />
    </HomeShell>
  );
}
