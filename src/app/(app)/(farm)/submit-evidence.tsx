import { Colors } from '@/constants/theme';
import { useState } from 'react';
import { PracticeIcon } from '@/components/practice-icon';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Card, FarmPage, Field, ui, FarmButton as Button } from '@/components/farm-dashboard-ui';
import { badgeEvidencePreviews, evidenceCriterionPreview, evidenceCriteriaPreviews, type EvidenceCriterionPreview, evidencePreviewStatuses, evidenceStatusLabels, validEvidenceDate, type EvidenceStatus } from '@/constants/evidence-preview';

export default function SubmitEvidenceScreen() {
  const { preview, practice } = useLocalSearchParams<{ preview?: string; practice?: string }>();
  const badgeCriterion = badgeEvidencePreviews.find(item => item.id === practice);
  const status = evidencePreviewStatuses.includes(preview as EvidenceStatus) ? preview as EvidenceStatus : null;
  const [selected, setSelected] = useState<EvidenceCriterionPreview | null>(null);
  const criterion = badgeCriterion ?? selected ?? (status ? evidenceCriterionPreview : null);
  if (!criterion) return <FarmPage title="Select criterion">
    <Text style={ui.muted}>Screen preview • All sample criteria are listed. Badge-to-criterion links are not defined yet.</Text>
    <Text style={ui.heading}>Choose a criterion</Text>
    <Text style={ui.muted}>These are examples, not the live program requirements.</Text>
    {evidenceCriteriaPreviews.map(item => <Card key={item.id} title={item.name}>
      <Text style={ui.body}>{item.description}</Text>
      <Text style={ui.muted}>{item.fields.map(field => `${field.label} (${field.required ? 'required' : 'optional'})`).join(' • ')}</Text>
      <Button label={`Preview ${item.name} form`} onPress={() => setSelected(item)} />
    </Card>)}
  </FarmPage>;
  return <EvidencePreview key={`${criterion.id}:${status ?? 'draft'}`} criterion={criterion} initialStatus={status ?? 'draft'} onChoose={() => setSelected(null)} canChoose={!status && !badgeCriterion} />;
}

// TODO(design): criterion selection, clarification/rejection, and file controls.
// All state is local: these examples never call a backend or create records.
function EvidencePreview({ initialStatus, criterion, onChoose, canChoose }: { initialStatus: EvidenceStatus; criterion: EvidenceCriterionPreview; onChoose: () => void; canChoose: boolean }) {
  const [status, setStatus] = useState(initialStatus);
  const [values, setValues] = useState<Record<string, string>>(initialStatus && initialStatus !== 'draft' ? { date: '2026-10-15', statement: 'We planted rye cover crops in the north field.' } : {});
  const [captions, setCaptions] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, string[]>>(initialStatus && initialStatus !== 'draft' ? { photo: ['sample-photo.jpg'] } : {});
  const [remove, setRemove] = useState<string | null>(null);
  const editable = status === 'draft' || status === 'needs_clarification';
  const complete = criterion.fields.every(field => !field.required || (field.type === 'image' || field.type === 'file' ? !!files[field.id]?.length : field.type === 'date' ? validEvidenceDate(values[field.id] ?? '') : !!values[field.id]?.trim()));
  function addSample(fieldId: string, extension: string) {
    setFiles(current => {
      const selected = current[fieldId] ?? [];
      if (selected.length >= 5) return current;
      let number = 1;
      while (selected.includes(`sample-${number}.${extension}`)) number++;
      return { ...current, [fieldId]: [...selected, `sample-${number}.${extension}`] };
    });
  }
  function newDraft() {
    setStatus('draft'); setValues({}); setCaptions({}); setFiles({}); setRemove(null);
  }
  return <FarmPage title={`Evidence for ${criterion.name}`}>
    <Text style={ui.muted}>Screen preview • Sample criterion and evidence. Changes stay on this page and are cleared when you leave.</Text>
    {canChoose && <Button label="Back to criterion selection" onPress={onChoose} />}
    <>
      <View style={ui.row}><View style={[ui.iconTile, { width: 56, height: 56 }]}><PracticeIcon name="leaf" size={32} /></View><View style={ui.grow}><Text style={ui.title}>{criterion.name}</Text><Text style={ui.muted}>{evidenceStatusLabels[status]} • Sample submission</Text></View></View>
      {status === 'draft' && <Text style={ui.muted}>First submission • Not yet reviewed</Text>}
      {status === 'needs_clarification' && <Card title="Clarification requested"><Text style={ui.body}>Sample request: Please explain which field was planted and add a clearer photo.</Text></Card>}
      {status === 'rejected' && <Card title="Rejection reason"><Text style={ui.body}>Sample reason: The evidence does not demonstrate this criterion. Start a new submission with evidence of this practice.</Text></Card>}
      <Text style={ui.body}>{criterion.description}</Text>
      <Card title="Required evidence">
        {criterion.fields.map(field => {
          const fileField = field.type === 'image' || field.type === 'file';
          const selected = files[field.id] ?? [];
          const dateError = field.type === 'date' && !!values[field.id] && !validEvidenceDate(values[field.id]);
          return <View key={field.id} style={ui.field}>
            <Text style={ui.label}>{field.label} ({field.required ? 'required' : 'optional'})</Text>
            <Text style={ui.muted}>{field.helpText}</Text>
            {fileField ? <>
              {selected.length === 0 && <Text style={ui.muted}>No file selected</Text>}
              {selected.map(name => <View key={name} style={ui.field}>
                <View style={[ui.row, { backgroundColor: Colors.light.primaryTint, borderRadius: 12, padding: 14 }]}><PracticeIcon name="check" /><Text style={[ui.body, ui.grow]}>{name} • Sample file</Text></View>
                <Button label={`View ${name}`} disabled />
                {editable && <Button label={`Remove ${name}`} onPress={() => setRemove(`${field.id}:${name}`)} />}
                {remove === `${field.id}:${name}` && <>
                  <Text style={ui.body}>Remove this sample file?</Text>
                  <Button label="Confirm remove" onPress={() => { setFiles(current => ({ ...current, [field.id]: selected.filter(file => file !== name) })); setRemove(null); }} />
                  <Button label="Cancel remove" onPress={() => setRemove(null)} />
                </>}
              </View>)}
              {editable && <>
                <Button label={field.type === 'image' ? `Upload ${field.label.toLowerCase()}` : 'Browse PDF'} disabled />
                <Button label={`Add sample ${field.type === 'image' ? 'photo' : 'PDF'}`} disabled={selected.length >= 5} onPress={() => addSample(field.id, field.type === 'image' ? 'jpg' : 'pdf')} />
              </>}
              <Text style={ui.muted}>{selected.length} of 5 files • {field.type === 'image' ? 'JPEG up to 1000×1000' : 'PDF up to 10 MB'}</Text>
            </> : <Field label={field.label} value={values[field.id] ?? ''} onChangeText={value => setValues(current => ({ ...current, [field.id]: value }))} editable={editable} multiline={field.type === 'text'} placeholder={field.type === 'date' ? 'YYYY-MM-DD' : field.helpText} error={dateError ? 'Enter a valid date as YYYY-MM-DD.' : undefined} />}
            <Field label={`Caption for ${field.label}`} value={captions[field.id] ?? ''} onChangeText={value => setCaptions(current => ({ ...current, [field.id]: value }))} editable={editable} />
          </View>;
        })}
      </Card>
      {editable && <>
        <Text style={ui.muted}>{complete ? 'Required evidence complete in this preview.' : 'Complete every required field before submitting.'}</Text>
        <Text style={ui.muted}>Saving drafts, uploading files, and sending evidence for review will be available when evidence services are connected.</Text>
        <Button label={status === 'needs_clarification' ? 'Resubmit for review' : 'Submit for review'} disabled />
      </>}
      {status === 'rejected' && <Button label="Preview a new submission" onPress={newDraft} />}
    </>
  </FarmPage>;
}
