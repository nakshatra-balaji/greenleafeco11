import { ReviewerHomeView } from '@/components/reviewer-home-view';
import { useAuth } from '@/hooks/use-auth';
import { useReviewerHomeData } from '@/hooks/use-role-home-data';
import { useSignOut } from '@/hooks/use-sign-out';

export function ReviewerHome() {
  const { profile } = useAuth();
  const { state, refetch } = useReviewerHomeData();
  const { signingOut, error, signOut } = useSignOut();

  return (
    <ReviewerHomeView
      name={profile?.name ?? ''}
      state={state}
      onRetry={refetch}
      // TODO: evidence-review-detail (plan 4.6) and the read-only criteria screen
      // aren't built yet, so Start review, queue cards, and rubrics stay disabled.
      onStartReview={undefined}
      onOpenSubmission={undefined}
      onViewRubrics={undefined}
      signOut={{ signingOut, error, onSignOut: () => void signOut() }}
    />
  );
}
