import { useLocalSearchParams, useRouter } from 'expo-router';

import { ReviewerHomeView } from '@/components/reviewer-home-view';
import { useAuth } from '@/hooks/use-auth';
import { useMyReviewerAccessOff } from '@/hooks/use-reviewer-access';
import { useReviewerHomeData } from '@/hooks/use-role-home-data';
import { isReviewDecisionMode } from '@/utils/review-decision';

export function ReviewerHome() {
  const router = useRouter();
  const { profile } = useAuth();
  const { state, refetch } = useReviewerHomeData();
  const accessOff = useMyReviewerAccessOff();
  // A decision screen returns here with the sample result in the route (GLE-141).
  const { reviewResult, reviewFarm, tab } = useLocalSearchParams<{ reviewResult?: string; reviewFarm?: string; tab?: string }>();
  const openSubmission = (id: string) => router.push({ pathname: '/review-submission', params: { id } });

  return (
    <ReviewerHomeView
      key={tab ?? 'Queue'}
      initialTab={tab === 'History' ? 'History' : 'Queue'}
      onOpenProfile={() => router.push('/reviewer-profile')}
      name={profile?.name ?? ''}
      state={state}
      onRetry={refetch}
      onStartReview={openSubmission}
      onOpenSubmission={openSubmission}
      onViewRubrics={() => router.push('/reviewer-criteria')}
      result={isReviewDecisionMode(reviewResult) && reviewFarm ? { mode: reviewResult, farm: reviewFarm } : null}
      onDismissResult={() => router.setParams({ reviewResult: undefined, reviewFarm: undefined })}
      accessOff={accessOff}
    />
  );
}
