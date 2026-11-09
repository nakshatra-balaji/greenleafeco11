import { useLocalSearchParams, useRouter } from 'expo-router';

import { ReviewerHomeView } from '@/components/reviewer-home-view';
import { useAuth } from '@/hooks/use-auth';
import { useReviewerHomeData } from '@/hooks/use-role-home-data';
import { useSignOut } from '@/hooks/use-sign-out';
import { isReviewDecisionMode } from '@/utils/review-decision';

export function ReviewerHome() {
  const router = useRouter();
  const { profile } = useAuth();
  const { state, refetch } = useReviewerHomeData();
  const { signingOut, error, signOut } = useSignOut();
  // A decision screen returns here with the sample result in the route (GLE-141).
  const { reviewResult, reviewFarm } = useLocalSearchParams<{ reviewResult?: string; reviewFarm?: string }>();
  const openSubmission = (id: string) => router.push({ pathname: '/review-submission', params: { id } });

  return (
    <ReviewerHomeView
      name={profile?.name ?? ''}
      state={state}
      onRetry={refetch}
      onStartReview={openSubmission}
      onOpenSubmission={openSubmission}
      // TODO: the read-only criteria screen isn't built yet.
      onViewRubrics={undefined}
      result={isReviewDecisionMode(reviewResult) && reviewFarm ? { mode: reviewResult, farm: reviewFarm } : null}
      onDismissResult={() => router.setParams({ reviewResult: undefined, reviewFarm: undefined })}
      signOut={{ signingOut, error, onSignOut: () => void signOut() }}
    />
  );
}
