import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking } from 'react-native';

import { ReviewSubmissionView } from '@/components/review-submission-view';
import { useReviewSubmission, type ReviewSubmissionState } from '@/hooks/use-review-submission';
import { isAppError, mapError } from '@/services/errors';
import { releaseReview, startReview } from '@/services/review-service';

// Review Submission (plan step 4.6). The submission comes through the route's
// `id`; `preview` shows the loading or error state, like the GLE-138 previews.
export default function ReviewSubmissionScreen() {
  const router = useRouter();
  const { id, preview } = useLocalSearchParams<{ id?: string; preview?: string }>();
  const { state, refetch, reload, fileLink } = useReviewSubmission(id);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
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

  // Starting or releasing the review, then showing who holds it now: after a
  // refusal, such as another reviewer starting first, that's them.
  async function changeReview(change: (submissionId: string) => Promise<unknown>) {
    if (!id || busy) return;
    setBusy(true);
    setActionError('');
    try {
      await change(id);
    } catch (caught) {
      setActionError((isAppError(caught) ? caught : mapError(caught)).message);
    } finally {
      setBusy(false);
      reload();
    }
  }

  // TODO(design): there's no file viewer; the file opens through its
  // five-minute link in the browser or the device's viewer.
  async function viewFile(fileId: string) {
    setActionError('');
    try {
      const url = await fileLink(fileId);
      if (!url) throw new Error('No link');
      await Linking.openURL(url);
    } catch {
      setActionError("This file couldn't be opened. Please try again.");
    }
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
      onStartReview={busy ? undefined : () => void changeReview(startReview)}
      onReleaseReview={busy ? undefined : () => void changeReview(releaseReview)}
      onViewFile={(fileId) => void viewFile(fileId)}
      actionError={actionError}
    />
  );
}
