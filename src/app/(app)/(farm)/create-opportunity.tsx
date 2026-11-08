import { FarmNavigation } from '@/components/farm-navigation';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Colors } from '@/constants/theme';
import { FarmSetupHeader } from '@/components/farm-setup-header';
import { useAuth } from '@/hooks/use-auth';
import { Card, FarmPage, Field, ui, FarmButton } from '@/components/farm-dashboard-ui';

export default function CreateOpportunityScreen() {
  const [accessTags, setAccessTags] = useState<string[]>([]);
  const [repeats, setRepeats] = useState(false);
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
  return <FarmPage title="Create opportunity"
    header={<View style={{ backgroundColor: Colors.light.mist, borderRadius: 24, paddingBottom: 16 }}>
      <FarmSetupHeader compact />
      <View style={{ paddingHorizontal: 12, gap: 4 }}>
        <Text style={ui.muted}>New opportunity</Text>
        <Text accessibilityRole="header" style={ui.heading}>Invite your community to help</Text>
      </View>
    </View>}
    navigation={<FarmNavigation selected="Home" />}
  >
    <Text style={ui.body}>Share the essentials volunteers need to arrive ready.</Text>
    <Card title="Opportunity basics" icon="soil">
      <View style={[ui.chip, { alignSelf: 'flex-start', backgroundColor: Colors.light.accent }]}><Text style={ui.body}>Required</Text></View>
      <Field label="Activity title" placeholder="Activity title" value={title} onChangeText={setTitle} />
      <Field label="Short description" value={description} onChangeText={setDescription} multiline placeholder="Help prepare garden beds and plant fall seedlings with our farm team." />
      <Field label="Volunteer capacity" value={capacity} onChangeText={setCapacity} numeric placeholder="Number of spots" />
    </Card>
    <Card title="Schedule" icon="calendar">
      <Field label="Date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
      <View style={ui.row}><View style={[ui.grow, { minWidth: 120 }]}><Field label="Starts" value={starts} onChangeText={setStarts} placeholder="09:00" /></View><View style={[ui.grow, { minWidth: 120 }]}><Field label="Ends" value={ends} onChangeText={setEnds} placeholder="12:00" /></View></View>
      <View style={ui.field}>
        <Text style={ui.label}>Repeats</Text>
        <Pressable accessibilityRole="switch" accessibilityLabel="Repeat weekly" accessibilityState={{ checked: repeats }} onPress={() => setRepeats(value => !value)} style={[ui.input, { justifyContent: 'center' }]}>
          <Text style={ui.body}>{repeats ? 'Weekly' : 'Does not repeat'} ⌄</Text>
        </Pressable>
      </View>
      <Field label="Completion requirements"  value={completion} onChangeText={setCompletion} placeholder="Example: complete assigned planting row" multiline />
    </Card>
    <Card title="Safety & access" icon="shield">
      <Field label="Safety information" value={safety} onChangeText={setSafety} multiline placeholder="What should volunteers know before arriving?" />
      <Text style={ui.label}>Accessibility information</Text>
      <View style={ui.row}>
        {['Wheelchair accessible', 'Moderate physical activity', 'Outdoor terrain'].map(label => {
          const selected = accessTags.includes(label);
          return <Pressable key={label} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: selected }} onPress={() => setAccessTags(current => selected ? current.filter(tag => tag !== label) : [...current, label])} style={[ui.chip, { minHeight: 48, justifyContent: 'center', borderWidth: 1, borderColor: selected ? Colors.light.primary : Colors.light.gray5, backgroundColor: selected ? Colors.light.mist : Colors.light.white }]}>
            <Text style={ui.body}>{selected ? '✓ ' : ''}{label}</Text>
          </Pressable>;
        })}
      </View>
      <Field label="Additional accessibility details"  value={access} onChangeText={setAccess} multiline placeholder="Describe terrain, physical activity, and wheelchair access." />
    </Card>
    <Card title="Token terms" icon="badge"><Field label="Activity value" value={tokens} onChangeText={setTokens} numeric placeholder="Tokens per completed signup" /><Text style={ui.muted}>Volunteers receive this farm’s tokens after completion is confirmed.</Text></Card>
    <Text accessibilityRole="header" style={ui.heading}>Live preview</Text>
    <Card><View style={ui.row}><View style={ui.chip}><Text style={ui.green}>Community view · Preview</Text></View></View><Text style={ui.cardTitle}>{title.trim() || 'Activity title'}</Text><Text style={ui.body}>{description.trim() || 'Your description will appear here.'}</Text><Text style={ui.muted}>{date || 'Date'} · {starts || 'Start'}–{ends || 'End'}{repeats ? ' · Weekly' : ''}</Text>
    {accessTags.length > 0 && <Text style={ui.muted}>{accessTags.join(' · ')}</Text>}<Text style={ui.muted}>{farm?.farm_name ?? 'Your farm'} · {capacity || '—'} spots · {tokens || '0'} tokens</Text></Card>
    <Text style={ui.muted}>Publishing and saved drafts are not available yet. This preview is not saved and is cleared when you leave.</Text>
    <FarmButton label="Post opportunity" disabled />
    <Pressable accessibilityRole="button" accessibilityLabel="Save as draft" accessibilityState={{ disabled: true }} disabled style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}><Text style={ui.muted}>Save as draft</Text></Pressable>
  </FarmPage>;
}
