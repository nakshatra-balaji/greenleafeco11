import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button } from '@/components/button';
import { Card, FarmPage, Field, ui, Unavailable } from '@/components/farm-dashboard-ui';

export default function SubmitEvidenceScreen() {
  const [date, setDate] = useState('');
  const [statement, setStatement] = useState('');
  return <FarmPage title="Submit evidence">
    <View><Text style={ui.title}>Cover Cropping</Text><Text style={ui.muted}>Form preview · Not submitted</Text></View>
    <Text style={ui.body}>Planting non-cash crops to protect and enrich soil between growing seasons. Cover crops reduce erosion, improve water retention, and add organic matter back into the soil.</Text>
    <Card title="Required evidence">
      <Text style={ui.muted}>Preview rubric. Final requirements will come from the program’s active criterion.</Text>
      <Text style={ui.label}>Soil sample photo</Text>
      <Button label="Upload soil sample photo" disabled />
      <Text style={ui.muted}>No photo uploaded. Secure evidence uploads are not available yet.</Text>
      <Field label="Cover crop planting date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
      <Field label="Farmer practice statement" value={statement} onChangeText={setStatement} multiline placeholder="Describe what you planted, where, and how it supports soil health." />
    </Card>
    <Unavailable evidence />
  </FarmPage>;
}
