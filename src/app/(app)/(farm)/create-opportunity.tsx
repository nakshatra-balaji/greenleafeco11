import { useState } from 'react';
import { Text, View } from 'react-native';
import { useAuth } from '@/hooks/use-auth';
import { Card, FarmPage, Field, ui, Unavailable } from '@/components/farm-dashboard-ui';

export default function CreateOpportunityScreen() {
  const { farm } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [starts, setStarts] = useState('');
  const [ends, setEnds] = useState('');
  const [completion, setCompletion] = useState('');
  const [safety, setSafety] = useState('');
  const [access, setAccess] = useState('');
  const [tokens, setTokens] = useState('');
  const [capacity, setCapacity] = useState('');
  return <FarmPage title="Create opportunity">
    <View><Text style={ui.heading}>Invite your community to help</Text><Text style={ui.muted}>Share the essentials volunteers need to arrive ready.</Text></View>
    <Card title="Opportunity basics" icon="soil">
      <Field label="Activity title" value={title} onChangeText={setTitle} />
      <Field label="Short description" value={description} onChangeText={setDescription} multiline placeholder="Help prepare garden beds and plant fall seedlings with our farm team." />
      <Field label="Volunteer capacity" value={capacity} onChangeText={setCapacity} numeric placeholder="Number of spots" />
    </Card>
    <Card title="Schedule" icon="calendar">
      <Field label="Date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
      <View style={ui.row}><View style={[ui.grow, { minWidth: 120 }]}><Field label="Starts" value={starts} onChangeText={setStarts} placeholder="09:00" /></View><View style={[ui.grow, { minWidth: 120 }]}><Field label="Ends" value={ends} onChangeText={setEnds} placeholder="12:00" /></View></View>
      <Field label="Completion requirements" value={completion} onChangeText={setCompletion} placeholder="Example: complete assigned planting row" multiline />
    </Card>
    <Card title="Safety & access" icon="shield">
      <Field label="Safety information" value={safety} onChangeText={setSafety} multiline placeholder="What should volunteers know before arriving?" />
      <Field label="Accessibility information" value={access} onChangeText={setAccess} multiline placeholder="Describe terrain, physical activity, and wheelchair access." />
    </Card>
    <Card title="Token terms" icon="badge"><Field label="Activity value" value={tokens} onChangeText={setTokens} numeric placeholder="Tokens per completed signup" /><Text style={ui.muted}>Volunteers receive this farm’s tokens after completion is confirmed.</Text></Card>
    <Text accessibilityRole="header" style={ui.heading}>Live preview</Text>
    <Card><View style={ui.row}><View style={ui.chip}><Text style={ui.green}>Community view · Preview</Text></View></View><Text style={ui.cardTitle}>{title.trim() || 'Activity title'}</Text><Text style={ui.body}>{description.trim() || 'Your description will appear here.'}</Text><Text style={ui.muted}>{date || 'Date'} · {starts || 'Start'}–{ends || 'End'}</Text><Text style={ui.muted}>{farm?.farm_name ?? 'Your farm'} · {capacity || '—'} spots · {tokens || '0'} tokens</Text></Card>
    <Unavailable />
  </FarmPage>;
}
