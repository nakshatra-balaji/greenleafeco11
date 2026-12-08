import { useAuth } from '@/hooks/use-auth';

export function useRouteAccess() {
  const auth = useAuth();
  const signedOut = auth.status === 'signedOut';
  const signedIn = auth.status === 'signedIn';
  const role = auth.profile?.role;
  const invitation = signedIn && auth.invitationIsPending;
  // Signed in from a reset link: held on the reset screen until the new
  // password is saved (api.md §3.1).
  const passwordReset = signedIn && !invitation && auth.passwordResetPending;
  const held = invitation || passwordReset;
  const farmWelcome =
    signedIn && !held && auth.justSignedUp && role === 'farm';
  const communityWelcome =
    signedIn && !held && auth.justSignedUp && role === 'community_member';
  const farmSetup =
    signedIn &&
    !held &&
    !auth.justSignedUp &&
    role === 'farm' &&
    auth.farm?.setup_at == null;
  const app =
    signedIn &&
    !held &&
    !farmWelcome &&
    !communityWelcome &&
    !farmSetup;
  // First run: with no administrator, signed-out visitors see only first-admin
  // setup. Signed-in users never see the public screens; they land on their
  // home or their remaining setup step.
  const publicRoutes = signedOut && auth.administratorExists === true;
  const createAdmin = signedOut && auth.administratorExists === false;
  const acceptInvitation = publicRoutes || invitation;
  const resetPassword = publicRoutes || passwordReset;

  return {
    loading: auth.status === 'loading',
    roleSelection: publicRoutes,
    publicRoutes,
    createAdmin,
    acceptInvitation,
    resetPassword,
    publicGroup: publicRoutes || createAdmin || acceptInvitation || resetPassword,
    farmWelcome,
    farmContact: farmWelcome || farmSetup,
    farmSetupGroup: farmWelcome || farmSetup,
    communityWelcome,
    app,
    appGroup: communityWelcome || app,
    admin: app && role === 'admin',
    farm: app && role === 'farm',
    reviewer: app && role === 'reviewer',
    community: app && role === 'community_member',
  };
}
