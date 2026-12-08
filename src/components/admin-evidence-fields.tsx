import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { CriteriaCard, CriteriaInput, CriteriaSelect, criteriaActionStyle, evidenceTypeLabels } from '@/components/admin-criteria-ui';
import { HomeActionButton, HomeMutedText } from '@/components/role-home-ui';
import { HomeLayout, MobileLayout, Wundergrow, WundergrowType } from '@/constants/theme';
import type { EvidenceFieldInput, EvidenceFieldType } from '@/services/criteria-service';

type FieldDraft = Omit<EvidenceFieldInput, 'fieldType'> & { fieldType: EvidenceFieldType | '' };
const emptyField: FieldDraft = { label: '', fieldType: '', helpText: '', required: true };
const fieldTypes: EvidenceFieldType[] = ['image', 'file', 'date', 'text'];
const typeOptions = fieldTypes.map(value => ({ value, label: evidenceTypeLabels[value] }));

export function AdminEvidenceFields({ fields, onChange, onEditing, disabled, errors }: {
  fields: EvidenceFieldInput[];
  onChange?: (fields: EvidenceFieldInput[]) => void;
  onEditing: (editing: boolean) => void;
  disabled: boolean;
  errors: Record<string, string>;
}) {
  const [editor, setEditor] = useState<{ index: number; field: FieldDraft } | null>(null);
  const [checked, setChecked] = useState(false);

  function open(index: number) {
    setEditor({ index, field: fields[index] ?? emptyField });
    setChecked(false);
    onEditing(true);
  }

  function close() {
    setEditor(null);
    onEditing(false);
  }

  function addOrUpdate() {
    if (!editor || !onChange || disabled) return;
    const { field, index } = editor;
    setChecked(true);
    if (!field.fieldType || !field.label.trim()) return;
    const next = fields.slice();
    next[index] = { ...field, label: field.label.trim(), fieldType: field.fieldType };
    onChange(next);
    close();
  }

  const update = (changes: Partial<FieldDraft>) => {
    setEditor(current => current && { ...current, field: { ...current.field, ...changes } });
  };

  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={[WundergrowType.smallStrong, { color: Wundergrow.forest }]}>Evidence fields</Text>
      {fields.map((field, index) => (
        <CriteriaCard key={index}>
          <Text style={[WundergrowType.smallStrong, { color: Wundergrow.forest }]}>{field.label}</Text>
          <HomeMutedText variant="staff">{`${evidenceTypeLabels[field.fieldType]} · ${field.required ? 'Required' : 'Optional'}`}</HomeMutedText>
          {field.helpText && <HomeMutedText variant="staff">{field.helpText}</HomeMutedText>}
          {Object.entries(errors).filter(([key]) => key.startsWith(`fields.${index}.`)).map(([key, message]) => (
            <Text key={key} accessibilityRole="alert" style={[WundergrowType.caption, { color: Wundergrow.error }]}>{message}</Text>
          ))}
          {onChange && !editor && (
            <View style={styles.row}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${field.label}`} disabled={disabled}
                onPress={() => open(index)} style={styles.textAction}>
                <Text style={[WundergrowType.smallStrong, { color: Wundergrow.forest }]}>Edit</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${field.label}`} disabled={disabled}
                onPress={() => onChange(fields.filter((_, position) => position !== index))} style={styles.textAction}>
                <Text style={[WundergrowType.smallStrong, { color: Wundergrow.error }]}>Remove</Text>
              </Pressable>
            </View>
          )}
        </CriteriaCard>
      ))}
      {editor && onChange ? (
        <CriteriaCard mist>
          <Text accessibilityRole="header" style={[WundergrowType.body, { color: Wundergrow.forest }]}>
            {editor.index === fields.length ? 'Add evidence field' : 'Edit evidence field'}
          </Text>
          <CriteriaInput label="Field name" value={editor.field.label} onChange={label => update({ label })}
            error={checked && !editor.field.label.trim() ? 'Add a field name.' : undefined} />
          <CriteriaSelect label="Field type" placeholder="Select a field type" options={typeOptions} value={editor.field.fieldType}
            onChange={fieldType => update({ fieldType })} error={checked && !editor.field.fieldType ? 'Choose a field type.' : undefined} />
          <CriteriaInput label="Help text (optional)" value={editor.field.helpText} multiline onChange={helpText => update({ helpText })} />
          <View style={styles.row}>
            <Text style={[WundergrowType.small, styles.grow, { color: Wundergrow.forest }]}>Required field</Text>
            <Switch accessibilityLabel="Required field" value={editor.field.required}
              trackColor={{ true: Wundergrow.leaf }} onValueChange={required => update({ required })} />
          </View>
          <HomeActionButton variant="staff" tone="secondary" style={criteriaActionStyle}
            label={editor.index === fields.length ? 'Add field' : 'Update field'} onPress={addOrUpdate} />
          <Pressable accessibilityRole="button" onPress={close} style={styles.textAction}>
            <Text style={[WundergrowType.small, { color: Wundergrow.forest }]}>Cancel</Text>
          </Pressable>
        </CriteriaCard>
      ) : (
        <>
          {fields.length === 0 && <HomeMutedText variant="staff">No evidence fields added yet.</HomeMutedText>}
          {onChange && <HomeActionButton variant="staff" tone="secondary" style={criteriaActionStyle}
            label="+ Add evidence field" onPress={disabled ? undefined : () => open(fields.length)} />}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: HomeLayout.itemGap },
  row: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.rowGap },
  grow: { flex: 1 },
  textAction: { minHeight: MobileLayout.minTouchTarget, justifyContent: 'center', alignSelf: 'flex-start' },
});
