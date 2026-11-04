import { ReviewerHomeView } from '@/components/reviewer-home-view';
import { useAuth } from '@/hooks/use-auth';
import { useReviewerHomeData } from '@/hooks/use-role-home-data';
import { useSignOut } from '@/hooks/use-sign-out';

export function ReviewerHome() {
  const { profile } = useAuth();
  const state = useReviewerHomeData();
  const { signingOut, error, signOut } = useSignOut();

  return (
    <ReviewerHomeView
      name={profile?.name ?? ''}
      state={state}
      // TODO: evidence-review-detail and the read-only criteria screen aren't built yet.
      onStartReview={undefined}
      onViewRubrics={undefined}
      signOut={{ signingOut, error, onSignOut: () => void signOut() }}
    />
  );
}
