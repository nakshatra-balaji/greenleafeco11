import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AdminCriteriaShell, CriteriaCard, CriteriaInput, criteriaActionStyle } from '@/components/admin-criteria-ui';
import { ErrorBanner } from '@/components/error-banner';
import { PracticeIcon } from '@/components/practice-icon';
import { HomeActionButton, HomeMutedText } from '@/components/role-home-ui';
import { Radii, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { BADGE_ICONS, type BadgeIcon, type BadgeTypeInput } from '@/services/badge-service';

export function AdminBadgeTypeEditor({ value, existing, saving, error, fieldErrors, confirmDuration, onChange, onSave, onConfirmDuration, onCancelDuration, onBack, backLabel, onCriteria, onHome, onAuditLog, onUsers, onMore }: {
  value: BadgeTypeInput & { durationText: string };
  existing: boolean;
  saving: boolean;
  error: string | null;
  fieldErrors: Record<string, string>;
  confirmDuration: boolean;
  onChange: (value: BadgeTypeInput & { durationText: string }) => void;
  onSave?: () => void;
  onConfirmDuration: () => void;
  onCancelDuration: () => void;
  onBack: () => void;
  backLabel?: string;
  onCriteria?: () => void;
  onHome?: () => void;
  onAuditLog?: () => void;
  onUsers?: () => void;
  onMore?: () => void;
}) {
  const theme = useTheme();
  return <AdminCriteriaShell title={existing ? 'Edit badge type' : 'Add badge type'} onBack={onBack}
    backLabel={backLabel} onCriteria={onCriteria} onHome={onHome} onUsers={onUsers} onAuditLog={onAuditLog} onMore={onMore} busy={saving}>
    {!existing && <HomeMutedText>New badge types start inactive so criteria can be added first.</HomeMutedText>}
    {error && <ErrorBanner message={error} />}
    <CriteriaInput label="Name" value={value.name} placeholder="e.g. Soil Health"
      error={fieldErrors.name} disabled={saving} onChange={name => onChange({ ...value, name })} />
    <CriteriaInput label="Description" value={value.description} placeholder="What this badge recognizes" multiline
      error={fieldErrors.description} disabled={saving} onChange={description => onChange({ ...value, description })} />
    <CriteriaInput label="Duration in months" value={value.durationText} placeholder="12" keyboardType="number-pad"
      error={fieldErrors.durationMonths} disabled={saving} onChange={durationText => onChange({ ...value, durationText })} />

    <View style={styles.section}>
      <Text style={[Typography.homeSmallBold, { color: fieldErrors.icon ? theme.danger : theme.forest }]}>Icon</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Badge icon" style={styles.icons}>
        {BADGE_ICONS.map(icon => <Pressable key={icon} accessibilityRole="radio" accessibilityLabel={icon}
          disabled={saving} accessibilityState={{ selected: value.icon === icon, disabled: saving }} onPress={() => onChange({ ...value, icon })}
          style={[styles.icon, { borderColor: value.icon === icon ? theme.primary : theme.borderSubtle, backgroundColor: value.icon === icon ? theme.mist : theme.white }]}>
          <PracticeIcon name={icon as BadgeIcon} color={theme.primary} />
        </Pressable>)}
      </View>
      {fieldErrors.icon && <Text accessibilityRole="alert" style={[Typography.homeSmall, { color: theme.danger }]}>{fieldErrors.icon}</Text>}
    </View>

    {confirmDuration && <CriteriaCard mist>
      <Text accessibilityRole="header" style={[Typography.homeSmallBold, { color: theme.forest }]}>Confirm duration change</Text>
      <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>Changing the duration may immediately change farms’ progress toward this badge. Badges already issued keep their current expiry date.</Text>
      <HomeActionButton variant="staff" style={criteriaActionStyle} label={saving ? 'Saving…' : 'Save duration change'} onPress={saving ? undefined : onConfirmDuration} />
      <HomeActionButton variant="staff" tone="secondary" style={criteriaActionStyle} label="Go back" onPress={saving ? undefined : onCancelDuration} />
    </CriteriaCard>}

    {!confirmDuration && <HomeActionButton variant="staff" style={criteriaActionStyle} label={saving ? 'Saving…' : 'Save badge type'} onPress={saving ? undefined : onSave} />}
  </AdminCriteriaShell>;
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  icon: { width: 52, height: 52, borderRadius: Radii.round, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
