import { useId, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { adminHomeNav } from '@/components/admin-home-nav';
import { HomeCard, HomeShell, HomeTextLink } from '@/components/role-home-ui';
import { HomeLayout, MobileLayout, Sizes, Spacing, Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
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
      {onBack && <HomeTextLink variant="staff" label={`‹ ${backLabel}`} onPress={busy ? undefined : onBack} />}
      {children}
    </HomeShell>
  );
}

export function CriterionChip({ status }: { status: CriterionStatus }) {
  const fill = { active: Wundergrow.lightMist, draft: Wundergrow.lime, inactive: Wundergrow.lightMist };
  return (
    <Text style={[WundergrowType.caption, styles.chip, { backgroundColor: fill[status], color: Wundergrow.forest }]}>
      {{ active: 'Active', draft: 'Draft', inactive: 'Inactive' }[status]}
    </Text>
  );
}

export function CriteriaCard({ children, mist = false }: { children: ReactNode; mist?: boolean }) {
  return <HomeCard variant="staff" style={[styles.card, mist && { backgroundColor: Wundergrow.lightMist }]}>{children}</HomeCard>;
}

function InputGroup({ label, id, error, children }: { label: string; id?: string; error?: string; children: ReactNode }) {
  return (
    <View style={styles.inputGroup}>
      <Text nativeID={id} style={[WundergrowType.caption, { color: Wundergrow.forest }]}>{label}</Text>
      {children}
      {error && <Text accessibilityRole="alert" style={[WundergrowType.caption, { color: Wundergrow.error }]}>{error}</Text>}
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
  const id = useId();
  const inputStyle = [WundergrowType.small, styles.input, multiline && styles.multiline,
    { backgroundColor: Wundergrow.white, color: Wundergrow.forest, borderColor: error ? Wundergrow.error : Wundergrow.mist }];
  return (
    <InputGroup label={label} id={id} error={error}>
      {onChange ? (
        <TextInput accessibilityLabel={label} accessibilityLabelledBy={id} accessibilityHint={error} value={value} onChangeText={onChange}
          editable={!disabled} placeholder={placeholder} placeholderTextColor={Wundergrow.darkGray} multiline={multiline}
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
  const [expanded, setExpanded] = useState(false);
  const display = options.find(option => option.value === value)?.label ?? placeholder;
  return (
    <InputGroup label={label} error={error}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${display}`}
        accessibilityState={{ expanded, disabled }} accessibilityHint={error} disabled={disabled}
        onPress={() => setExpanded(current => !current)}
        style={[styles.input, styles.selector, { backgroundColor: Wundergrow.white, borderColor: error ? Wundergrow.error : Wundergrow.mist }]}>
        <Text style={[WundergrowType.small, styles.grow, { color: Wundergrow.forest }]}>{display}</Text>
        <Text accessible={false} style={{ color: Wundergrow.forest }}>{expanded ? '⌃' : '⌄'}</Text>
      </Pressable>
      {expanded && !disabled && (
        <View accessibilityRole="radiogroup" accessibilityLabel={label}>
          {options.map(option => (
            <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ selected: option.value === value }}
              onPress={() => { onChange(option.value); setExpanded(false); }}
              style={[styles.input, { backgroundColor: option.value === value ? Wundergrow.lightMist : Wundergrow.white, borderColor: Wundergrow.mist }]}>
              <Text style={[WundergrowType.small, { color: Wundergrow.forest }]}>{option.label}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </InputGroup>
  );
}

export const criteriaActionStyle = { minHeight: 56, borderRadius: WundergrowLayout.controlRadius };

const styles = StyleSheet.create({
  card: { padding: Spacing.three, gap: HomeLayout.itemGap, borderRadius: WundergrowLayout.cardRadius },
  chip: { alignSelf: 'flex-start', paddingHorizontal: Spacing.two, paddingVertical: Spacing.one, borderRadius: WundergrowLayout.controlRadius, overflow: 'hidden' },
  inputGroup: { gap: HomeLayout.itemGap },
  input: {
    minHeight: MobileLayout.minTouchTarget, borderRadius: WundergrowLayout.controlRadius, borderWidth: Sizes.hairline,
    paddingHorizontal: Spacing.three, paddingVertical: Spacing.inputPadding,
  },
  multiline: { minHeight: 88, textAlignVertical: 'top' },
  selector: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.itemGap },
  grow: { flex: 1 },
});
