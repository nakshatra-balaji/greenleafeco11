import { useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from '@/components/button';
import { Card, ui } from '@/components/farm-dashboard-ui';
import { evidenceCriterionPreview, evidencePreviewStatuses, evidenceStatusLabels } from '@/constants/evidence-preview';

// TODO(design): draft, approved, and rejected dashboard rows.
export function FarmEvidence() {
  const router = useRouter();
  const [preview, setPreview] = useState(false);
  return <>
    <Text accessibilityRole="header" style={ui.heading}>Evidence status</Text>
    <Button label="＋ Submit evidence" onPress={() => router.push('/submit-evidence')} />
    <Text style={ui.muted}>Evidence records are not connected yet.</Text>
    <Button label={preview ? 'Close sample submissions' : 'Preview sample submissions'} onPress={() => setPreview(!preview)} />
    {preview ? <>
      <Text style={ui.muted}>Sample submissions • Not your farm’s records.</Text>
      {evidencePreviewStatuses.map(status => <Card key={status}>
        <Text style={ui.body}>{evidenceCriterionPreview.name} — {evidenceStatusLabels[status]}</Text>
        <Button label={`Preview ${evidenceStatusLabels[status].toLowerCase()}`} onPress={() => router.push({ pathname: '/submit-evidence', params: { preview: status } })} />
      </Card>)}
    </> : <Card><Text style={ui.body}>No evidence status to display</Text><Text style={ui.muted}>Submission history will appear here when evidence services are available.</Text></Card>}
  </>;
}
