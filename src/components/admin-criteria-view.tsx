import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AdminCriteriaShell, criteriaActionStyle } from '@/components/admin-criteria-ui';
import { PracticeIcon } from '@/components/practice-icon';
import { ErrorBanner } from '@/components/error-banner';
import { HomeActionButton, HomeCard, HomeMutedText, HomeSectionTitle } from '@/components/role-home-ui';
import { HomeLayout, Spacing, Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
import type { AdminBadgeType } from '@/services/badge-service';

export type AdminBadgeTypesState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; badgeTypes: AdminBadgeType[] };

export function AdminCriteriaView({ state, busyId, onRetry, onAdd, onEdit, onToggle, onBack, onHome, onUsers, onAuditLog, onMore }: {
  state: AdminBadgeTypesState;
  busyId: string | null;
  onRetry: () => void;
  onAdd: () => void;
  onEdit: (id: string) => void;
  onToggle: (badgeType: AdminBadgeType) => void;
  onBack?: () => void;
  onHome: () => void;
  onAuditLog?: () => void;
  onUsers?: () => void;
  onMore?: () => void;
}) {
  return <AdminCriteriaShell title="Badge types" onHome={onHome} onUsers={onUsers} onAuditLog={onAuditLog} onMore={onMore} onCriteria={onBack} onBack={onBack}>
    <HomeSectionTitle variant="staff">Manage badge types</HomeSectionTitle>
    <HomeActionButton variant="staff" label="Add badge type" onPress={onAdd} style={criteriaActionStyle} />

    {state.status === 'loading' ? <>
      <HomeMutedText variant="staff">Loading badge types…</HomeMutedText>
      {[0, 1, 2].map(key => <HomeCard key={key} variant="staff" style={styles.card}>
        <View accessible accessibilityLabel="Loading badge type" accessibilityState={{ busy: true }} style={[styles.skeleton, { backgroundColor: Wundergrow.lightMist }]} />
      </HomeCard>)}
    </> : state.status === 'error' ? <>
      <ErrorBanner message={state.message} />
      <HomeActionButton variant="staff" tone="secondary" style={criteriaActionStyle} label="Try again" onPress={onRetry} />
    </> : state.badgeTypes.length === 0 ? <HomeCard variant="staff" style={styles.card}>
      <Text style={[WundergrowType.smallStrong, { color: Wundergrow.forest }]}>No badge types yet</Text>
      <HomeMutedText variant="staff">Add the first badge type before creating criteria.</HomeMutedText>
    </HomeCard> : state.badgeTypes.map(type => <HomeCard key={type.id} variant="staff" style={styles.card}>
      <View style={styles.row}>
        <View style={[styles.icon, { backgroundColor: Wundergrow.lightMist }]}><PracticeIcon name={type.icon} color={Wundergrow.leaf} /></View>
        <View style={styles.grow}>
          <Text style={[WundergrowType.smallStrong, { color: Wundergrow.forest }]}>{type.name}</Text>
          <HomeMutedText variant="staff">{`${type.durationMonths} ${type.durationMonths === 1 ? 'month' : 'months'} · ${type.active ? 'Active' : 'Inactive'}`}</HomeMutedText>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${type.name}`} onPress={() => onEdit(type.id)} style={styles.textButton}>
          <Text style={[WundergrowType.smallStrong, { color: Wundergrow.leaf }]}>Edit</Text>
        </Pressable>
      </View>
      {type.description && <Text style={[WundergrowType.small, { color: Wundergrow.darkGray }]}>{type.description}</Text>}
      <HomeActionButton
        variant="staff"
        tone="secondary"
        style={criteriaActionStyle}
        label={busyId === type.id ? 'Saving…' : type.active ? 'Turn off' : 'Turn on'}
        onPress={busyId === null ? () => onToggle(type) : undefined}
      />
    </HomeCard>)}
  </AdminCriteriaShell>;
}

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0, gap: 4 },
  card: { padding: Spacing.three, gap: HomeLayout.itemGap, borderRadius: WundergrowLayout.cardRadius },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  textButton: { minHeight: 48, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  skeleton: { height: 72, borderRadius: 12 },
});
