import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ChevronLeftIcon, QueueEmptyLeafIcon, VolunteerCalendarIcon } from '@/components/icons';
import { HomeActionButton, HomeCard, HomeMutedText, HomeShell, HomeTextLink } from '@/components/role-home-ui';
import { ReviewerLayout } from '@/constants/reviewer-layout';
import { ReviewerTypography } from '@/constants/theme';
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
    style={[heading ? ReviewerTypography.smallSemibold : ReviewerTypography.small, { color: heading ? theme.reviewerForest : theme.reviewerMuted }]}>{value}</Text>;
  const criterion = state.status === 'ready' ? state.criteria.find(item => item.id === selectedId) : undefined;
  const groups = state.status === 'ready' ? state.badgeTypes.map(type => ({ ...type, criteria: state.criteria.filter(item => item.badgeTypeId === type.id) })).filter(group => group.criteria.length) : [];
  const badgeName = state.status === 'ready' ? state.badgeTypes.find(type => type.id === criterion?.badgeTypeId)?.name : undefined;
  return <HomeShell variant="reviewer" name="" pageTitle={selectedId ? 'Criterion details' : 'Criteria'} nav={nav} fixedHeader
    account={{ onPress: onProfile }}>
    {selectedId && <HomeTextLink label="‹ All criteria" onPress={onBack} />}
    {state.status === 'loading' ? <>
      <Text accessibilityRole="header" style={[ReviewerTypography.sectionTitle, { color: theme.reviewerForest }]}>Loading criteria</Text>
      <Text style={[ReviewerTypography.small, { color: theme.reviewerMuted }]}>Fetching active criteria and their badge types.</Text>
      {[0, 1, 2].map(key => <HomeCard key={key} variant="reviewer" style={styles.card}>
        <View accessible accessibilityLabel="Loading criteria" accessibilityState={{ busy: true }} style={styles.skeleton}>
          {[80, 100, 45].map(width => <View key={width} style={{ height: 18, width: `${width}%`, borderRadius: 20, backgroundColor: theme.reviewerCanvas }} />)}
        </View>
      </HomeCard>)}
    </> : state.status === 'error' ? <>
      <Text accessibilityRole="header" style={[ReviewerTypography.sectionTitle, { color: theme.reviewerForest }]}>Criteria reference</Text>
      <HomeCard variant="reviewer" style={styles.card}>
        <View accessibilityRole="alert" style={styles.section}>
          <Text accessibilityRole="header" style={[ReviewerTypography.cardTitle, { color: theme.reviewerForest }]}>Couldn’t load criteria</Text>
          <Text style={[ReviewerTypography.small, { color: theme.reviewerMuted }]}>Please check your connection and try again.</Text>
          <HomeActionButton variant="reviewer" tone="secondary" label="Try again" onPress={onRetry} />
        </View>
      </HomeCard>
    </> : selectedId ? criterion ? <>
      <Text style={[ReviewerTypography.caption, { color: theme.reviewerMuted }]}>{`${badgeName ?? 'Program'} badge · Active`}</Text>
      <Text accessibilityRole="header" style={[ReviewerTypography.sectionTitle, { color: theme.reviewerForest }]}>{criterion.name}</Text>
      {text(criterion.description ?? 'No description available.')}
      <View style={[styles.notice, { backgroundColor: theme.reviewerCanvas }]}>
        {text('Read-only reference', true)}
        {text('Use this rubric when reviewing evidence. Criteria cannot be edited here.')}
      </View>
      <Text accessibilityRole="header" style={[ReviewerTypography.cardTitle, { color: theme.reviewerForest }]}>Approval rubric</Text>
      <HomeCard variant="reviewer" style={styles.card}>{text(criterion.rubric ?? 'No approval rubric available.')}</HomeCard>
      <Text accessibilityRole="header" style={[ReviewerTypography.cardTitle, { color: theme.reviewerForest }]}>Evidence requirements</Text>
      <HomeMutedText>{`${criterion.fields.filter(field => field.required).length} required fields · ${criterion.fields.filter(field => !field.required).length} optional fields`}</HomeMutedText>
      {criterion.fields.length === 0 && <HomeMutedText>No evidence requirements defined.</HomeMutedText>}
      {criterion.fields.map(field => <HomeCard key={field.id} variant="reviewer" style={styles.card}>
        {text(field.label, true)}
        <HomeMutedText>{`${fieldLabels[field.fieldType]} · ${field.required ? 'Required' : 'Optional'}`}</HomeMutedText>
        {field.helpText && text(field.helpText)}
      </HomeCard>)}
    </> : <HomeCard variant="reviewer" style={styles.card}>{text('Criterion unavailable', true)}{text('This criterion is no longer available in the active program reference.')}</HomeCard> : <>
      <Text accessibilityRole="header" style={[ReviewerTypography.sectionTitle, { color: theme.reviewerForest }]}>{state.criteria.length ? 'Active criteria' : 'Criteria reference'}</Text>
      {state.criteria.length > 0 && <Text style={[ReviewerTypography.small, { color: theme.reviewerMuted }]}>{`${state.criteria.length} ${state.criteria.length === 1 ? 'criterion' : 'criteria'} · ${groups.length} badge ${groups.length === 1 ? 'type' : 'types'}`}</Text>}
      {state.criteria.length === 0 ? <HomeCard variant="reviewer" style={styles.empty}>
        <View style={[styles.emblem, { backgroundColor: theme.reviewerCanvas }]}><QueueEmptyLeafIcon /></View>
        <Text accessibilityRole="header" style={[ReviewerTypography.cardTitle, { color: theme.reviewerForest }]}>No active criteria yet</Text>
        <Text style={[ReviewerTypography.body, styles.centered, { color: theme.reviewerMuted }]}>Active criteria will appear here when available.</Text>
      </HomeCard> : groups.map(group => <View key={group.id} style={styles.section}>
        <Text accessibilityRole="header" style={[ReviewerTypography.cardTitle, { color: theme.reviewerForest }]}>{group.name}</Text>
        <Text style={[ReviewerTypography.caption, { color: theme.reviewerMuted }]}>{`${group.criteria.length} active ${group.criteria.length === 1 ? 'criterion' : 'criteria'}`}</Text>
        {group.criteria.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`View ${item.name}`} onPress={() => onSelect(item.id)} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
          <HomeCard variant="reviewer" style={styles.card}>
            <View style={styles.row}>
              <View style={styles.grow}>
                <Text style={[ReviewerTypography.cardTitle, { color: theme.reviewerForest }]}>{item.name}</Text>
                {item.description && <Text style={[ReviewerTypography.body, { color: theme.reviewerMuted }]}>{item.description}</Text>}
              </View>
              <View style={styles.chevron}><ChevronLeftIcon /></View>
            </View>
            <EvidenceTypes types={[...new Set(item.fields.map(field => field.fieldType))]} />
          </HomeCard>
        </Pressable>)}
      </View>)}
    </>}
  </HomeShell>;
}

const evidenceAssets = {
  image: require('../../assets/reviewer/evidence-camera.svg'),
  file: require('../../assets/reviewer/evidence-file.svg'),
  text: require('../../assets/reviewer/evidence-text.svg'),
} as const;

function EvidenceTypes({ types }: { types: EvidenceFieldType[] }) {
  if (types.length === 0) return null;
  return <View accessibilityLabel={`Evidence types: ${types.map(type => fieldLabels[type]).join(', ')}`} style={styles.evidenceTypes}>
    {types.map(type => type === 'date'
      ? <View key={type} style={styles.evidenceIcon}><VolunteerCalendarIcon /></View>
      : <Image key={type} source={evidenceAssets[type]} contentFit="contain" style={styles.evidenceIcon} />)}
  </View>;
}
const styles = StyleSheet.create({
  card: { minHeight: 124, padding: ReviewerLayout.cardPadding, gap: 12, justifyContent: 'center' }, section: { gap: 12 },
  notice: { padding: 16, borderRadius: ReviewerLayout.cardRadius, gap: ReviewerLayout.fieldGap },
  empty: { padding: 32, minHeight: 310, alignItems: 'center', justifyContent: 'center', gap: 24 },
  emblem: { width: 80, height: 80, padding: 20, borderRadius: 40 },
  skeleton: { gap: 16 }, row: { flexDirection: 'row', alignItems: 'center', gap: 12 }, grow: { flex: 1, gap: 4 },
  chevron: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '180deg' }] },
  evidenceTypes: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  evidenceIcon: { width: 24, height: 24 },
  centered: { textAlign: 'center' },
});
