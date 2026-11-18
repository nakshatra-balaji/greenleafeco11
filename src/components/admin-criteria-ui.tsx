import { useId, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { adminHomeNav } from '@/components/admin-home-nav';
import { HomeCard, HomeShell, HomeTextLink } from '@/components/role-home-ui';
import { HomeLayout, MobileLayout, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CriterionStatus, EvidenceFieldType } from '@/services/criteria-service';

export const evidenceTypeLabels: Record<EvidenceFieldType, string> = {
  image: 'Image upload',
  file: 'File upload',
  date: 'Date',
  text: 'Text',
};

export function evidenceFieldCount(count: number) {
  return `${count} evidence ${count === 1 ? 'field' : 'fields'}`;
}

export function AdminCriteriaShell({ title, children, onHome, onUsers, onAuditLog, onCriteria, onMore, onBack, busy = false, backLabel = 'Back to Criteria' }: {
  title: string;
  children: ReactNode;
  onHome?: () => void;
  onUsers?: () => void;
  onAuditLog?: () => void;
  onCriteria?: () => void;
  onMore?: () => void;
  onBack?: () => void;
  backLabel?: string;
  busy?: boolean;
}) {
  return (
    <HomeShell variant="staff" name="" pageCaption="Administration" pageTitle={title} fixedHeader keyboardShouldPersistTaps="handled"
      nav={adminHomeNav({ selected: 'Criteria', onHome: busy ? undefined : onHome, onUsers: busy ? undefined : onUsers, onAuditLog: busy ? undefined : onAuditLog, onCriteria: busy ? undefined : onCriteria, onMore: busy ? undefined : onMore })}>
      {onBack && <HomeTextLink label={`‹ ${backLabel}`} onPress={busy ? undefined : onBack} />}
      {children}
    </HomeShell>
  );
}

export function CriterionChip({ status }: { status: CriterionStatus }) {
  const theme = useTheme();
  const fill = { active: theme.mist, draft: theme.accent, inactive: theme.gray5 };
  return (
    <Text style={[Typography.homeCaption, styles.chip, { backgroundColor: fill[status], color: theme.forest }]}>
      {{ active: 'Active', draft: 'Draft', inactive: 'Inactive' }[status]}
    </Text>
  );
}

export function CriteriaCard({ children, mist = false }: { children: ReactNode; mist?: boolean }) {
  const theme = useTheme();
  return <HomeCard variant="staff" style={[styles.card, mist && { backgroundColor: theme.mist }]}>{children}</HomeCard>;
}

function InputGroup({ label, id, error, children }: { label: string; id?: string; error?: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.inputGroup}>
      <Text nativeID={id} style={[Typography.homeCaption, { color: theme.forest }]}>{label}</Text>
      {children}
      {error && <Text accessibilityRole="alert" style={[Typography.homeCaption, { color: theme.danger }]}>{error}</Text>}
    </View>
  );
}

export function CriteriaInput({ label, value, onChange, placeholder, multiline, error, disabled, keyboardType }: {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  error?: string;
  disabled?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
}) {
  const theme = useTheme();
  const id = useId();
  const inputStyle = [Typography.homeSmall, styles.input, multiline && styles.multiline,
    { backgroundColor: theme.white, color: theme.forest, borderColor: error ? theme.danger : theme.borderSubtle }];
  return (
    <InputGroup label={label} id={id} error={error}>
      {onChange ? (
        <TextInput accessibilityLabel={label} accessibilityLabelledBy={id} accessibilityHint={error} value={value} onChangeText={onChange}
          editable={!disabled} placeholder={placeholder} placeholderTextColor={theme.gray2} multiline={multiline}
          keyboardType={keyboardType} autoCapitalize="sentences" style={inputStyle} />
      ) : (
        <Text selectable style={inputStyle}>{value || 'Not provided'}</Text>
      )}
    </InputGroup>
  );
}

export function CriteriaSelect<T extends string>({ label, value, options, onChange, error, disabled, placeholder }: {
  label: string;
  value: T | '';
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  error?: string;
  disabled?: boolean;
  placeholder: string;
}) {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);
  const display = options.find(option => option.value === value)?.label ?? placeholder;
  return (
    <InputGroup label={label} error={error}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${display}`}
        accessibilityState={{ expanded, disabled }} accessibilityHint={error} disabled={disabled}
        onPress={() => setExpanded(current => !current)}
        style={[styles.input, styles.selector, { backgroundColor: theme.white, borderColor: error ? theme.danger : theme.borderSubtle }]}>
        <Text style={[Typography.homeSmall, styles.grow, { color: theme.forest }]}>{display}</Text>
        <Text accessible={false} style={{ color: theme.forest }}>{expanded ? '⌃' : '⌄'}</Text>
      </Pressable>
      {expanded && !disabled && (
        <View accessibilityRole="radiogroup" accessibilityLabel={label}>
          {options.map(option => (
            <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ selected: option.value === value }}
              onPress={() => { onChange(option.value); setExpanded(false); }}
              style={[styles.input, { backgroundColor: option.value === value ? theme.mist : theme.white, borderColor: theme.borderSubtle }]}>
              <Text style={[Typography.homeSmall, { color: theme.forest }]}>{option.label}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </InputGroup>
  );
}

export const criteriaActionStyle = { minHeight: 56, borderRadius: Radii.round };

const styles = StyleSheet.create({
  card: { padding: Spacing.three, gap: HomeLayout.itemGap, borderRadius: Radii.homeCommunity },
  chip: { alignSelf: 'flex-start', paddingHorizontal: Spacing.two, paddingVertical: Spacing.one, borderRadius: Radii.pill, overflow: 'hidden' },
  inputGroup: { gap: HomeLayout.itemGap },
  input: {
    minHeight: MobileLayout.minTouchTarget, borderRadius: Radii.pill, borderWidth: Sizes.hairline,
    paddingHorizontal: Spacing.three, paddingVertical: Spacing.inputPadding,
  },
  multiline: { minHeight: 88, textAlignVertical: 'top' },
  selector: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.itemGap },
  grow: { flex: 1 },
});
