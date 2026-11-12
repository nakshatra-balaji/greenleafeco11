import { ApprovalNotice } from '@/components/farm-approval-notice';
import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';

import { CriteriaSelection, type CriteriaSelectionState, type SelectableCriterion } from '@/components/criteria-selection';
import { ErrorBanner } from '@/components/error-banner';
import { EvidenceHeader } from '@/components/evidence-ui';
import { FarmPage } from '@/components/farm-dashboard-ui';
import { FarmNavigation } from '@/components/farm-navigation';
import { toAppError, useEvidenceCriteria, type EvidenceCriteriaData } from '@/hooks/use-farm-evidence';
import type { Criterion } from '@/services/criteria-service';
import { startSubmission } from '@/services/evidence-service';

function toSelectable(criterion: Criterion): SelectableCriterion {
  return {
    id: criterion.id,
    name: criterion.name,
    description: criterion.description ?? '',
    active: true,
    fields: criterion.fields.map((field) => ({
      id: field.id,
      label: field.label,
      type: field.fieldType,
      required: field.required,
      helpText: field.helpText ?? '',
    })),
  };
}

function toSelectionState(state: ReturnType<typeof useEvidenceCriteria>['state']): CriteriaSelectionState {
  if (state.status === 'loading') return { status: 'loading' };
  if (state.status === 'error') return { status: 'error', message: state.message };
  return {
    status: 'ready',
    criteria: state.data.criteria.map(toSelectable),
    submissions: state.data.submissions.map((submission) => ({ criterionId: submission.criterionId, status: submission.status })),
  };
}

/** The farm's latest submitted or approved submission for a criterion, if any. */
function finishedSubmission(data: EvidenceCriteriaData, criterionId: string) {
  return data.submissions.find((submission) =>
    submission.criterionId === criterionId && (submission.status === 'submitted' || submission.status === 'approved'));
}

/**
 * Every active program criterion in one list (plan step 4.2), opened from the
 * Badges tab's All program criteria. Real criteria aren't assigned to badges
 * yet, so this list stands in for the Badges tab's sample practice lists
 * (project-owner decision, 2026-11-09). A criterion the farm has a draft or
 * clarification for is left out; those open from the dashboard's evidence rows.
 */
export function EvidenceCriteriaScreen() {
  const router = useRouter();
  const { farm } = useAuth();
  const { state, reload } = useEvidenceCriteria();
  const starting = useRef(false);
  const [error, setError] = useState('');

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/home', params: { tab: 'Badges' } });
  }

  async function start(criterion: SelectableCriterion) {
    if (starting.current || !farm?.approval_status) return;
    starting.current = true;
    setError('');
    try {
      const draft = await startSubmission(criterion.id);
      router.push({ pathname: '/submit-evidence', params: { submission: draft.id } });
    } catch (caught) {
      // Most likely the farm already has an open submission for it, started
      // elsewhere; the refreshed list leaves the criterion out.
      setError(toAppError(caught).message);
      reload();
    } finally {
      starting.current = false;
    }
  }

  function open(criterion: SelectableCriterion) {
    if (state.status !== 'ready') return;
    const submission = finishedSubmission(state.data, criterion.id);
    if (submission) router.push({ pathname: '/submit-evidence', params: { submission: submission.id } });
  }

  return <FarmPage
    header={<EvidenceHeader eyebrow="Select Criterion" title="Program criteria" onBack={back} />}
    navigation={<FarmNavigation selected="Badges" />}
  >
    {!!error && <ErrorBanner message={error} />}
    {!farm?.approval_status && <ApprovalNotice />}
    <CriteriaSelection
      submissionDisabled={!farm?.approval_status}
      description="Choose a criterion to submit evidence for."
      state={toSelectionState(state)}
      onSelect={(criterion) => void start(criterion)}
      onOpenSubmission={open}
      onRetry={reload}
      onBack={back}
    />
  </FarmPage>;
}
