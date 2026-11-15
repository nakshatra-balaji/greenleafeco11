import { Pressable, StyleSheet, Text, View } from 'react-native';

import { QueueEmptyLeafIcon } from '@/components/icons';
import { HomeActionButton, HomeCard, HomeMutedText, HomeSectionTitle, HomeShell, HomeTextLink } from '@/components/role-home-ui';
import { ReviewerLayout } from '@/constants/reviewer-layout';
import { Typography } from '@/constants/theme';
import { useReviewerNav } from '@/hooks/use-reviewer-nav';
import { useTheme } from '@/hooks/use-theme';
import type { BadgeType } from '@/services/badge-service';
import type { Criterion, EvidenceFieldType } from '@/services/criteria-service';

export type CriteriaState = { status: 'loading' } | { status: 'error' } | {
  status: 'ready'; criteria: Criterion[]; badgeTypes: BadgeType[];
};
const fieldLabels: Record<EvidenceFieldType, string> = { text: 'Text', date: 'Date', image: 'Image', file: 'File' };

export function ReviewerCriteriaView({ state, selectedId, onRetry, onSelect, onBack, onHome, onProfile }: {
  state: CriteriaState; selectedId?: string; onRetry: () => void; onSelect: (id: string) => void;
  onBack: () => void; onHome: (tab: 'Queue' | 'History') => void; onProfile: () => void;
}) {
  const theme = useTheme();
  const nav = useReviewerNav('Criteria', { onHome: () => onHome('Queue'), onCriteria: onBack, onProfile });
  const text = (value: string, heading = false) => <Text selectable accessibilityRole={heading ? 'header' : undefined}
    style={[heading ? Typography.homeSmallBold : Typography.homeSmall, { color: heading ? theme.forest : theme.gray2 }]}>{value}</Text>;
  const criterion = state.status === 'ready' ? state.criteria.find(item => item.id === selectedId) : undefined;
  const groups = state.status === 'ready' ? state.badgeTypes.map(type => ({ ...type, criteria: state.criteria.filter(item => item.badgeTypeId === type.id) })).filter(group => group.criteria.length) : [];
  const badgeName = state.status === 'ready' ? state.badgeTypes.find(type => type.id === criterion?.badgeTypeId)?.name : undefined;
  return <HomeShell variant="reviewer" name="" pageTitle={selectedId ? 'Criterion details' : 'Criteria'} nav={nav} fixedHeader>
    {selectedId && <HomeTextLink label="‹ All criteria" onPress={onBack} />}
    {state.status === 'loading' ? <>
      <HomeSectionTitle>Loading criteria</HomeSectionTitle>
      <HomeMutedText>Fetching active criteria and their badge types.</HomeMutedText>
      {[0, 1, 2].map(key => <HomeCard key={key} variant="reviewer" style={styles.card}>
        <View accessible accessibilityLabel="Loading criteria" accessibilityState={{ busy: true }} style={styles.skeleton}>
          {[80, 100, 45].map(width => <View key={width} style={{ height: 18, width: `${width}%`, borderRadius: 20, backgroundColor: theme.mist }} />)}
        </View>
      </HomeCard>)}
    </> : state.status === 'error' ? <>
      <HomeSectionTitle>Criteria reference</HomeSectionTitle>
      <HomeCard variant="reviewer" style={styles.card}>
        <View accessibilityRole="alert" style={styles.section}>
          {text('Couldn’t load criteria', true)}
          {text('Please check your connection and try again.')}
          <HomeActionButton variant="reviewer" tone="secondary" label="Try again" onPress={onRetry} />
        </View>
      </HomeCard>
    </> : selectedId ? criterion ? <>
      <HomeMutedText>{`${badgeName ?? 'Program'} badge · Active`}</HomeMutedText>
      <HomeSectionTitle>{criterion.name}</HomeSectionTitle>
      {text(criterion.description ?? 'No description available.')}
      <View style={[styles.notice, { backgroundColor: theme.mist }]}>
        {text('Read-only reference', true)}
        {text('Use this rubric when reviewing evidence. Criteria cannot be edited here.')}
      </View>
      <HomeSectionTitle>Approval rubric</HomeSectionTitle>
      <HomeCard variant="reviewer" style={styles.card}>{text(criterion.rubric ?? 'No approval rubric available.')}</HomeCard>
      <HomeSectionTitle>Evidence requirements</HomeSectionTitle>
      <HomeMutedText>{`${criterion.fields.filter(field => field.required).length} required fields · ${criterion.fields.filter(field => !field.required).length} optional fields`}</HomeMutedText>
      {criterion.fields.length === 0 && <HomeMutedText>No evidence requirements defined.</HomeMutedText>}
      {criterion.fields.map(field => <HomeCard key={field.id} variant="reviewer" style={styles.card}>
        {text(field.label, true)}
        <HomeMutedText>{`${fieldLabels[field.fieldType]} · ${field.required ? 'Required' : 'Optional'}`}</HomeMutedText>
        {field.helpText && text(field.helpText)}
      </HomeCard>)}
    </> : <HomeCard variant="reviewer" style={styles.card}>{text('Criterion unavailable', true)}{text('This criterion is no longer available in the active program reference.')}</HomeCard> : <>
      <HomeSectionTitle>{state.criteria.length ? 'Active criteria' : 'Criteria reference'}</HomeSectionTitle>
      {state.criteria.length > 0 && <HomeMutedText>{`${state.criteria.length} ${state.criteria.length === 1 ? 'criterion' : 'criteria'} · ${groups.length} badge ${groups.length === 1 ? 'type' : 'types'}`}</HomeMutedText>}
      <HomeMutedText>Browse approval rubrics and evidence requirements. Read-only reference.</HomeMutedText>
      {state.criteria.length === 0 ? <HomeCard variant="reviewer" style={styles.empty}>
        <View style={[styles.emblem, { backgroundColor: theme.mist }]}><QueueEmptyLeafIcon /></View>
        {text('No active criteria yet', true)}
        {text('Active criteria will appear here when available.')}
      </HomeCard> : groups.map(group => <View key={group.id} style={styles.section}>
        <HomeSectionTitle>{group.name}</HomeSectionTitle>
        <HomeMutedText>{`${group.criteria.length} active ${group.criteria.length === 1 ? 'criterion' : 'criteria'}`}</HomeMutedText>
        {group.criteria.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`View ${item.name}`} onPress={() => onSelect(item.id)} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
          <HomeCard variant="reviewer" style={styles.card}>
            <View style={styles.row}><Text style={[Typography.homeSmallBold, styles.grow, { color: theme.forest }]}>{item.name}</Text><Text style={{ color: theme.forest, fontSize: 26 }}>›</Text></View>
            {item.description && text(item.description)}
            <HomeMutedText>{[...new Set(item.fields.map(field => fieldLabels[field.fieldType]))].join(' · ') || 'No evidence fields'}</HomeMutedText>
          </HomeCard>
        </Pressable>)}
      </View>)}
    </>}
  </HomeShell>;
}
const styles = StyleSheet.create({
  card: { padding: ReviewerLayout.cardPadding, gap: ReviewerLayout.fieldGap }, section: { gap: 12 },
  notice: { padding: 16, borderRadius: ReviewerLayout.cardRadius, gap: ReviewerLayout.fieldGap },
  empty: { padding: 32, minHeight: 310, alignItems: 'center', justifyContent: 'center', gap: 24 },
  emblem: { width: 80, height: 80, padding: 20, borderRadius: 40 },
  skeleton: { gap: 16 }, row: { flexDirection: 'row', alignItems: 'center', gap: 12 }, grow: { flex: 1 },
});
