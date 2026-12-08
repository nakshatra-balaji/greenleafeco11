import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AdminCriteriaShell, CriteriaCard, CriterionChip, criteriaActionStyle, evidenceFieldCount } from '@/components/admin-criteria-ui';
import { ErrorBanner } from '@/components/error-banner';
import { ChevronLeftSmallIcon } from '@/components/icons';
import { HomeActionButton, HomeMutedText, HomeSectionTitle } from '@/components/role-home-ui';
import { HomeLayout, Sizes, Wundergrow, WundergrowType } from '@/constants/theme';
import { listAllBadgeTypes, type AdminBadgeType } from '@/services/badge-service';
import { listAllCriteria, type AdminCriterion } from '@/services/criteria-service';
import { isAppError } from '@/services/errors';

type Listing =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; types: AdminBadgeType[]; criteria: AdminCriterion[] };

export default function AdminCriteriaScreen() {
  const router = useRouter();
  const [state, setState] = useState<Listing>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(useCallback(() => {
    if (attempt > 0) setState({ status: 'loading' });
    let active = true;
    Promise.all([listAllBadgeTypes(), listAllCriteria()]).then(
      ([types, criteria]) => { if (active) setState({ status: 'ready', types, criteria }); },
      error => { if (active) setState({ status: 'error', message: isAppError(error) ? error.message : 'Criteria could not be loaded.' }); },
    );
    return () => { active = false; };
  }, [attempt]));

  return (
    <AdminCriteriaShell title="Regenerative Criteria" onHome={() => router.dismissTo('/home')} onUsers={() => router.replace('/users')} onAuditLog={() => router.replace('/audit')} onMore={() => router.replace('/admin-more')}>
      <HomeMutedText variant="staff">Define the practices farms must demonstrate to earn sustainability badges.</HomeMutedText>
      <HomeActionButton variant="staff" style={criteriaActionStyle} label="+ Add criterion"
        onPress={state.status === 'ready' && state.types.length > 0 ? () => router.push('/criterion') : undefined} />
      <CriteriaCard>
        <HomeSectionTitle variant="staff">Badge types</HomeSectionTitle>
        <HomeActionButton variant="staff" style={criteriaActionStyle} label="Manage badge types" onPress={() => router.push('/badge-types')} />
        <HomeActionButton variant="staff" tone="secondary" style={criteriaActionStyle} label="+ Add badge type" onPress={() => router.push('/badge-type')} />
      </CriteriaCard>
      {state.status === 'loading' && <HomeMutedText variant="staff">Loading criteria…</HomeMutedText>}
      {state.status === 'error' && <>
        <ErrorBanner message={state.message} />
        <HomeActionButton variant="staff" style={criteriaActionStyle} label="Try again" onPress={() => setAttempt(value => value + 1)} />
      </>}
      {state.status === 'ready' && <>
        {state.criteria.length === 0 && <HomeMutedText variant="staff">{state.types.length ? 'No criteria yet.' : 'Add a badge type to start creating criteria.'}</HomeMutedText>}
        {state.types.map(type => {
          const criteria = state.criteria.filter(criterion => criterion.badgeTypeId === type.id);
          if (criteria.length === 0) return null;
          return (
            <View key={type.id} style={styles.group}>
              <HomeSectionTitle variant="staff">{`${type.name} · ${criteria.length}`}</HomeSectionTitle>
              {criteria.map(criterion => (
                <CriteriaCard key={criterion.id}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`${criterion.name}, ${criterion.status}`}
                    style={styles.group} onPress={() => router.push({ pathname: '/criterion', params: { id: criterion.id } })}>
                    <View style={styles.row}>
                      <Text style={[WundergrowType.body, styles.grow, { color: Wundergrow.forest }]}>{criterion.name}</Text>
                      <CriterionChip status={criterion.status} />
                    </View>
                    {criterion.description && <Text numberOfLines={3} style={[WundergrowType.caption, { color: Wundergrow.darkGray }]}>{criterion.description}</Text>}
                    <View style={styles.row}>
                      <Text style={[WundergrowType.caption, styles.grow, { color: Wundergrow.darkGray }]}>{evidenceFieldCount(criterion.fields.length)}</Text>
                      <View style={styles.chevron}><ChevronLeftSmallIcon /></View>
                    </View>
                  </Pressable>
                </CriteriaCard>
              ))}
            </View>
          );
        })}
      </>}
    </AdminCriteriaShell>
  );
}

const styles = StyleSheet.create({
  group: { gap: HomeLayout.itemGap },
  row: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.itemGap },
  grow: { flex: 1 },
  chevron: { width: Sizes.homeSmallChevron, height: Sizes.homeSmallChevron, transform: [{ rotate: '180deg' }] },
});
