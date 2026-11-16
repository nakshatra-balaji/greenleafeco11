import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { ReviewerCriteriaView, type CriteriaState } from '@/components/reviewer-criteria-view';
import { listBadgeTypes } from '@/services/badge-service';
import { listActiveCriteria } from '@/services/criteria-service';

export default function ReviewerCriteriaScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<CriteriaState>({ status: 'loading' });
  useEffect(() => {
    let active = true;
    Promise.all([listActiveCriteria(), listBadgeTypes()]).then(
      ([criteria, badgeTypes]) => { if (active) setState({ status: 'ready', criteria, badgeTypes }); },
      () => { if (active) setState({ status: 'error' }); },
    );
    return () => { active = false; };
  }, [attempt]);
  return <ReviewerCriteriaView state={state} selectedId={id}
    onRetry={() => { setState({ status: 'loading' }); setAttempt(value => value + 1); }}
    onSelect={criterionId => router.push({ pathname: '/reviewer-criteria', params: { id: criterionId } })}
    onBack={() => router.replace('/reviewer-criteria')}
    onHome={tab => router.replace({ pathname: '/home', params: { tab } })}
    onProfile={() => router.push('/reviewer-profile')} />;
}
