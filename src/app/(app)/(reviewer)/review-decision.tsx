import { useLocalSearchParams, useRouter } from 'expo-router';

import { ReviewDecisionView } from '@/components/review-decision-view';
import { useReviewSubmission } from '@/hooks/use-review-submission';
import { isReviewDecisionMode } from '@/utils/review-decision';

// Decision screens (plan step 4.7): `id` is the submission, `mode` is approve,
// reject, or clarify. Nothing is written: confirming returns to the queue with
// a labeled sample result (GLE-141 is frontend only).
export default function ReviewDecisionScreen() {
  const router = useRouter();
  const { id, mode } = useLocalSearchParams<{ id?: string; mode?: string }>();
  const { state } = useReviewSubmission(id);
  const decision = isReviewDecisionMode(mode) ? mode : 'approve';

  function backToReview() {
    if (router.canGoBack()) router.back();
    else if (id) router.replace({ pathname: '/review-submission', params: { id } });
    else router.replace('/home');
  }

  return (
    <ReviewDecisionView
      mode={decision}
      state={state}
      onCancel={backToReview}
      // TODO: recordDecision() (plan 3.4) isn't connected. The notes are dropped.
      onConfirm={
        state.status === 'ready'
          ? () => router.dismissTo({ pathname: '/home', params: { reviewResult: decision, reviewFarm: state.data.farm.name } })
          : undefined
      }
    />
  );
}
