import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ErrorBanner } from '@/components/error-banner';
import { PracticeIcon } from '@/components/practice-icon';
import { HomeCard, HomeMutedText, HomeSectionTitle, HomeShell, HomeTextLink } from '@/components/role-home-ui';
import { TextField } from '@/components/text-field';
import { Radii, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { BADGE_ICONS, type BadgeIcon, type BadgeTypeInput } from '@/services/badge-service';

export function AdminBadgeTypeEditor({ value, existing, saving, error, fieldErrors, confirmDuration, onChange, onSave, onConfirmDuration, onCancelDuration, onBack }: {
  value: BadgeTypeInput & { durationText: string };
  existing: boolean;
  saving: boolean;
  error: string | null;
  fieldErrors: Record<string, string>;
  confirmDuration: boolean;
  onChange: (value: BadgeTypeInput & { durationText: string }) => void;
  onSave: () => void;
  onConfirmDuration: () => void;
  onCancelDuration: () => void;
  onBack: () => void;
}) {
  const theme = useTheme();
  const nav = [{ label: 'Criteria', icon: <PracticeIcon name="badge" />, selected: true, onPress: onBack }];
  const validation = (field: string) => fieldErrors[field]
    ? { status: 'error' as const, message: fieldErrors[field] }
    : { status: 'none' as const };

  return <HomeShell variant="staff" name="" pageTitle={existing ? 'Edit badge type' : 'Add badge type'} nav={nav} fixedHeader>
    <HomeTextLink label="‹ Badge types" onPress={onBack} />
    <HomeSectionTitle>{existing ? 'Badge type details' : 'New badge type'}</HomeSectionTitle>
    <HomeMutedText>{existing ? 'Changes apply anywhere this badge type is shown.' : 'New badge types start inactive so criteria can be added first.'}</HomeMutedText>
    {error && <ErrorBanner message={error} />}
    <TextField rounded label="Name" value={value.name} placeholder="e.g. Soil Health"
      validation={validation('name')} onChangeText={name => onChange({ ...value, name })} />
    <TextField rounded label="Description" value={value.description} placeholder="What this badge recognizes"
      validation={validation('description')} onChangeText={description => onChange({ ...value, description })} />
    <TextField rounded label="Duration in months" value={value.durationText} placeholder="12" keyboardType="number-pad"
      validation={validation('durationMonths')} onChangeText={durationText => onChange({ ...value, durationText })} />

    <View style={styles.section}>
      <Text style={[Typography.homeSmallBold, { color: fieldErrors.icon ? theme.danger : theme.forest }]}>Icon</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Badge icon" style={styles.icons}>
        {BADGE_ICONS.map(icon => <Pressable key={icon} accessibilityRole="radio" accessibilityLabel={icon}
          accessibilityState={{ selected: value.icon === icon }} onPress={() => onChange({ ...value, icon })}
          style={[styles.icon, { borderColor: value.icon === icon ? theme.primary : theme.borderSubtle, backgroundColor: value.icon === icon ? theme.mist : theme.white }]}>
          <PracticeIcon name={icon as BadgeIcon} color={theme.primary} />
        </Pressable>)}
      </View>
      {fieldErrors.icon && <Text accessibilityRole="alert" style={[Typography.homeSmall, { color: theme.danger }]}>{fieldErrors.icon}</Text>}
    </View>

    {confirmDuration && <HomeCard variant="staff" style={styles.confirm}>
      <Text accessibilityRole="header" style={[Typography.homeSmallBold, { color: theme.forest }]}>Confirm duration change</Text>
      <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>Changing the duration may immediately change farms’ progress toward this badge. Badges already issued keep their current expiry date.</Text>
      <Button rounded label={saving ? 'Saving…' : 'Save duration change'} disabled={saving} onPress={onConfirmDuration} />
      <Button rounded variant="outline" label="Go back" disabled={saving} onPress={onCancelDuration} />
    </HomeCard>}

    {!confirmDuration && <Button rounded label={saving ? 'Saving…' : 'Save badge type'} disabled={saving} onPress={onSave} />}
  </HomeShell>;
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  icon: { width: 52, height: 52, borderRadius: Radii.round, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  confirm: { padding: 18, gap: 12 },
});
