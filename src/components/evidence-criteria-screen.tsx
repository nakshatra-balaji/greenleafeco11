import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CriteriaSelection, type CriteriaSelectionState, type SelectableCriterion } from '@/components/criteria-selection';
import { ErrorBanner } from '@/components/error-banner';
import { EvidenceHeader, EvidenceNotice, formatDate } from '@/components/evidence-ui';
import { ApprovalNotice } from '@/components/farm-approval-notice';
import { Card, FarmPage, ui } from '@/components/farm-dashboard-ui';
import { FarmNavigation } from '@/components/farm-navigation';
import { useAuth } from '@/hooks/use-auth';
import { toAppError, useEvidenceCriteria, type EvidenceCriteriaData } from '@/hooks/use-farm-evidence';
import type { BadgeCriterionProgress, BadgeProgress, FarmBadge } from '@/services/badge-service';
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

/** Where the farm stands on each of the badge's criteria, by criterion ID. */
function standings(badge: BadgeProgress | undefined): Map<string, BadgeCriterionProgress> {
  return new Map((badge?.criteria ?? []).map((criterion) => [criterion.id, criterion]));
}

function toSelectionState(
  state: ReturnType<typeof useEvidenceCriteria>['state'],
  badge: BadgeProgress | undefined,
): CriteriaSelectionState {
  if (state.status === 'loading') return { status: 'loading' };
  if (state.status === 'error') return { status: 'error', message: state.message };
  // The badge type is unknown, or was retired after the link was made.
  if (!badge) return { status: 'error', message: "That badge couldn't be found." };
  const standing = standings(badge);
  return {
    status: 'ready',
    criteria: state.data.criteria.map(toSelectable),
    submissions: state.data.criteria.flatMap((criterion) => {
      const status = standing.get(criterion.id)?.status ?? 'not_started';
      return status === 'not_started' ? [] : [{ criterionId: criterion.id, status }];
    }),
  };
}

function findBadge(data: EvidenceCriteriaData, badgeTypeId: string) {
  return data.progress.find((item) => item.badgeType.id === badgeTypeId);
}

/**
 * A badge's page (badges plan step 3.2), at `/submit-evidence?badge={id}`,
 * opened from the Badges tab: the badge type's active criteria, each with
 * where the farm stands on it. This is where a farm starts a submission.
 * The standing comes from the farm's badge progress, so an approval that no
 * longer counts toward the badge shows as not started.
 */
export function EvidenceCriteriaScreen({ badgeTypeId }: { badgeTypeId: string }) {
  const router = useRouter();
  const { farm } = useAuth();
  const { state, reload } = useEvidenceCriteria(badgeTypeId);
  const starting = useRef(false);
  const [error, setError] = useState('');
  const badge = state.status === 'ready' ? findBadge(state.data, badgeTypeId) : undefined;

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/home', params: { tab: 'Badges' } });
  }

  function openSubmission(id: string) {
    router.push({ pathname: '/submit-evidence', params: { submission: id, from: 'badge' } });
  }

  async function start(criterion: SelectableCriterion) {
    if (starting.current || !farm?.approval_status) return;
    starting.current = true;
    setError('');
    try {
      const draft = await startSubmission(criterion.id);
      openSubmission(draft.id);
    } catch (caught) {
      // Most likely the farm already has an open submission for it, started
      // elsewhere; the refreshed list shows it.
      setError(toAppError(caught).message);
      reload();
    } finally {
      starting.current = false;
    }
  }

  function open(criterion: SelectableCriterion) {
    const id = standings(badge).get(criterion.id)?.submissionId;
    if (id) openSubmission(id);
  }

  return <FarmPage
    header={<EvidenceHeader eyebrow="Select Criterion" title={badge?.badgeType.name ?? 'Badge criteria'} onBack={back} />}
    navigation={<FarmNavigation selected="Badges" />}
  >
    {!!error && <ErrorBanner message={error} />}
    {!!badge?.badgeType.description && <Text style={styles.description}>{badge.badgeType.description}</Text>}
    {badge?.badge && <BadgeStanding badge={badge.badge} />}
    {!farm?.approval_status && <ApprovalNotice />}
    <CriteriaSelection
      submissionDisabled={!farm?.approval_status}
      description="Choose a criterion to submit evidence for."
      icon={badge?.badgeType.icon}
      state={toSelectionState(state, badge)}
      onSelect={(criterion) => void start(criterion)}
      onOpenSubmission={open}
      onContinue={open}
      onRetry={reload}
      onBack={back}
    />
    {badge && badge.totalCount > 0 && <Text style={ui.muted}>All criteria are required. {badge.approvedCount} of {badge.totalCount} criteria approved.</Text>}
  </FarmPage>;
}

// TODO(design): the badge pages have no earned or expired state in the frames.
function BadgeStanding({ badge }: { badge: FarmBadge }) {
  if (badge.status === 'expired') {
    return <EvidenceNotice text={`This badge expired on ${formatDate(badge.expiresAt)}. Submit new evidence for each criterion to earn it again.`} />;
  }
  return <Card title="Badge earned" icon="check">
    <Text style={ui.body}>Valid until {formatDate(badge.expiresAt)}.</Text>
    <View style={styles.badgeId}>
      <Text style={ui.muted}>Badge ID</Text>
      <Text selectable style={ui.body}>{badge.publicId}</Text>
    </View>
  </Card>;
}

const styles = StyleSheet.create({
  description: { ...ui.muted, fontSize: 15, lineHeight: 23 },
  badgeId: { gap: 4 },
});
