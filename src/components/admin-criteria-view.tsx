import { Pressable, StyleSheet, Text, View } from 'react-native';

import { NavAuditIcon, NavCriteriaBadgeIcon, NavHomeIcon, NavMoreIcon, NavUsersIcon } from '@/components/icons';
import { PracticeIcon } from '@/components/practice-icon';
import { ErrorBanner } from '@/components/error-banner';
import { HomeActionButton, HomeCard, HomeMutedText, HomeSectionTitle, HomeShell } from '@/components/role-home-ui';
import { Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { AdminBadgeType } from '@/services/badge-service';

export type AdminBadgeTypesState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; badgeTypes: AdminBadgeType[] };

export function AdminCriteriaView({ state, busyId, onRetry, onAdd, onEdit, onToggle, onHome, onAuditLog }: {
  state: AdminBadgeTypesState;
  busyId: string | null;
  onRetry: () => void;
  onAdd: () => void;
  onEdit: (id: string) => void;
  onToggle: (badgeType: AdminBadgeType) => void;
  onHome: () => void;
  onAuditLog?: () => void;
}) {
  const theme = useTheme();
  const nav = [
    { label: 'Home', icon: <NavHomeIcon />, onPress: onHome },
    { label: 'Users', icon: <NavUsersIcon /> },
    { label: 'Criteria', icon: <NavCriteriaBadgeIcon />, selected: true },
    { label: 'Audit log', icon: <NavAuditIcon />, onPress: onAuditLog },
    { label: 'More', icon: <NavMoreIcon /> },
  ];

  return <HomeShell variant="staff" name="" pageTitle="Criteria" nav={nav} fixedHeader>
    <View style={styles.headingRow}>
      <View style={styles.grow}>
        <HomeSectionTitle>Badge types</HomeSectionTitle>
        <HomeMutedText>Manage the practices that group program criteria.</HomeMutedText>
      </View>
      <HomeActionButton variant="staff" label="Add badge type" onPress={onAdd} style={styles.addButton} />
    </View>

    {state.status === 'loading' ? <>
      <HomeMutedText>Loading badge types…</HomeMutedText>
      {[0, 1, 2].map(key => <HomeCard key={key} variant="staff" style={styles.card}>
        <View accessible accessibilityLabel="Loading badge type" accessibilityState={{ busy: true }} style={[styles.skeleton, { backgroundColor: theme.mist }]} />
      </HomeCard>)}
    </> : state.status === 'error' ? <>
      <ErrorBanner message={state.message} />
      <HomeActionButton variant="staff" tone="secondary" label="Try again" onPress={onRetry} />
    </> : state.badgeTypes.length === 0 ? <HomeCard variant="staff" style={styles.card}>
      <Text style={[Typography.homeSmallBold, { color: theme.forest }]}>No badge types yet</Text>
      <HomeMutedText>Add the first badge type before creating criteria.</HomeMutedText>
    </HomeCard> : state.badgeTypes.map(type => <HomeCard key={type.id} variant="staff" style={styles.card}>
      <View style={styles.row}>
        <View style={[styles.icon, { backgroundColor: theme.mist }]}><PracticeIcon name={type.icon} color={theme.primary} /></View>
        <View style={styles.grow}>
          <Text style={[Typography.homeSmallBold, { color: theme.forest }]}>{type.name}</Text>
          <HomeMutedText>{`${type.durationMonths} ${type.durationMonths === 1 ? 'month' : 'months'} · ${type.active ? 'Active' : 'Inactive'}`}</HomeMutedText>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${type.name}`} onPress={() => onEdit(type.id)} style={styles.textButton}>
          <Text style={[Typography.homeSmallBold, { color: theme.primary }]}>Edit</Text>
        </Pressable>
      </View>
      {type.description && <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>{type.description}</Text>}
      <HomeActionButton
        variant="staff"
        tone="secondary"
        label={busyId === type.id ? 'Saving…' : type.active ? 'Turn off' : 'Turn on'}
        onPress={busyId === null ? () => onToggle(type) : undefined}
      />
    </HomeCard>)}
  </HomeShell>;
}

const styles = StyleSheet.create({
  headingRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  grow: { flex: 1, minWidth: 0, gap: 4 },
  addButton: { width: 150 },
  card: { padding: 18, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  textButton: { minHeight: 48, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  skeleton: { height: 72, borderRadius: 12 },
});
