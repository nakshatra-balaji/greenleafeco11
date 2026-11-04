import { useAuth } from '@/hooks/use-auth';

export function useRouteAccess() {
  const auth = useAuth();
  const signedOut = auth.status === 'signedOut';
  const signedIn = auth.status === 'signedIn';
  const role = auth.profile?.role;
  const invitation = signedIn && auth.invitationIsPending;
  const farmWelcome =
    signedIn && !invitation && auth.justSignedUp && role === 'farm';
  const communityWelcome =
    signedIn && !invitation && auth.justSignedUp && role === 'community_member';
  const farmSetup =
    signedIn &&
    !invitation &&
    !auth.justSignedUp &&
    role === 'farm' &&
    auth.farm?.setup_at == null;
  const app =
    signedIn &&
    !invitation &&
    !farmWelcome &&
    !communityWelcome &&
    !farmSetup;
  const publicRoutes = signedOut;
  const createAdmin = signedOut && auth.administratorExists === false;
  const acceptInvitation = publicRoutes || invitation;

  return {
    loading: auth.status === 'loading',
    roleSelection: signedOut || (signedIn && !invitation),
    publicRoutes,
    createAdmin,
    acceptInvitation,
    publicGroup: signedOut || signedIn,
    farmWelcome,
    farmContact: farmWelcome || farmSetup,
    farmSetupGroup: farmWelcome || farmSetup,
    communityWelcome,
    app,
    appGroup: communityWelcome || app,
    admin: app && role === 'admin',
    farm: app && role === 'farm',
  };
}
