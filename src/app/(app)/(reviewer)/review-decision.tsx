import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { ReviewDecisionView } from '@/components/review-decision-view';
import { useReviewSubmission } from '@/hooks/use-review-submission';
import { isAppError, mapError } from '@/services/errors';
import { recordDecision, startReview } from '@/services/review-service';
import { isReviewDecisionMode, REVIEW_DECISIONS } from '@/utils/review-decision';

// Decision screens (plan step 4.7): `id` is the submission, `mode` is approve,
// reject, or clarify. Confirming records the decision and returns to the queue.
export default function ReviewDecisionScreen() {
  const router = useRouter();
  const { id, mode } = useLocalSearchParams<{ id?: string; mode?: string }>();
  const { state } = useReviewSubmission(id);
  const decision = isReviewDecisionMode(mode) ? mode : 'approve';
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function backToReview() {
    if (router.canGoBack()) router.back();
    else if (id) router.replace({ pathname: '/review-submission', params: { id } });
    else router.replace('/home');
  }

  async function confirm(notes: string) {
    if (!id || state.status !== 'ready' || saving) return;
    setSaving(true);
    setError('');
    try {
      // Only the reviewer holding the review can decide; deciding without
      // starting first starts it. Starting a review the caller holds returns it.
      if (!state.data.heldBy?.self) await startReview(id);
      await recordDecision(id, { outcome: REVIEW_DECISIONS[decision].outcome, reason: notes || null });
      router.dismissTo({ pathname: '/home', params: { reviewResult: decision, reviewFarm: state.data.farm.name } });
    } catch (caught) {
      setError((isAppError(caught) ? caught : mapError(caught)).message);
      setSaving(false);
    }
  }

  return (
    <ReviewDecisionView
      mode={decision}
      state={state}
      onCancel={backToReview}
      onConfirm={state.status === 'ready' && !saving ? (notes) => void confirm(notes) : undefined}
      error={error}
    />
  );
}
