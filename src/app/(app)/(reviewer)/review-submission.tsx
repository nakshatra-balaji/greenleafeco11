import { useLocalSearchParams, useRouter } from 'expo-router';

import { ReviewSubmissionView } from '@/components/review-submission-view';
import { useReviewSubmission, type ReviewSubmissionState } from '@/hooks/use-review-submission';

// Review Submission (plan step 4.6). The submission comes through the route's
// `id`; `preview` shows the loading or error state, like the GLE-138 previews.
export default function ReviewSubmissionScreen() {
  const router = useRouter();
  const { id, preview } = useLocalSearchParams<{ id?: string; preview?: string }>();
  const { state, refetch } = useReviewSubmission(id);
  const shown: ReviewSubmissionState =
    preview === 'loading'
      ? { status: 'loading' }
      : preview === 'error'
        ? { status: 'error', message: 'Unable to load the submission.' }
        : state;

  function backToQueue() {
    if (router.canGoBack()) router.back();
    else router.replace('/home');
  }

  return (
    <ReviewSubmissionView
      state={shown}
      onBack={backToQueue}
      onRetry={() => {
        router.setParams({ preview: undefined });
        refetch();
      }}
      onDecide={id ? (mode) => router.push({ pathname: '/review-decision', params: { id, mode } }) : undefined}
      // TODO: startReview(), releaseReview() and signed file links (plan 2.4, 3.3,
      // 3.4) aren't connected; GLE-141 is frontend only.
      onStartReview={undefined}
      onReleaseReview={undefined}
      onViewFile={undefined}
    />
  );
}
