import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { Card, Field, ui } from '@/components/farm-dashboard-ui';
import { useAuth } from '@/hooks/use-auth';

/** Presentation preview until settings persistence and notification contracts exist. */
export function FarmSettings() {
  const { farm } = useAuth();
  const [name, setName] = useState(farm?.farm_name ?? '');
  const [location, setLocation] = useState([farm?.address_city, farm?.address_state].filter(Boolean).join(', '));
  const [email, setEmail] = useState(farm?.contact_email ?? '');
  const [units, setUnits] = useState('Acres (ac)');
  const [unitsOpen, setUnitsOpen] = useState(false);
  const [evidence, setEvidence] = useState(true);
  const [volunteers, setVolunteers] = useState(true);
  return <>
    <Card>
      <Text accessibilityRole="header" style={ui.heading}>Farm profile</Text>
      <Field label="Farm name" value={name} onChangeText={setName} />
      <Field label="Location" value={location} onChangeText={setLocation} />
      <Field label="Contact email" value={email} onChangeText={setEmail} />
      <Text style={ui.muted}>Use your farm’s contact email for farm updates.</Text>
    </Card>
    <Card>
      <Text accessibilityRole="header" style={ui.heading}>Preferences</Text>
      <View style={ui.field}>
        <Text style={ui.label}>Land area units</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Land area units: ${units}`} accessibilityState={{ expanded: unitsOpen }} onPress={() => setUnitsOpen(!unitsOpen)} style={[ui.input, styles.select]}>
          <Text style={ui.body}>{units}</Text><Text style={ui.muted}>⌄</Text>
        </Pressable>
        {unitsOpen && <View accessibilityRole="radiogroup" style={styles.options}>{['Acres (ac)', 'Hectares (ha)'].map(option => <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: units === option }} onPress={() => { setUnits(option); setUnitsOpen(false); }} style={styles.option}><Text style={units === option ? ui.green : ui.body}>{option}</Text></Pressable>)}</View>}
      </View>
      <Preference label="Evidence updates" description="Review results and requests for more info." value={evidence} onChange={setEvidence} />
      <Preference label="Volunteer reminders" description="Upcoming activities and new sign-ups." value={volunteers} onChange={setVolunteers} />
      <View style={styles.divider} />
      <Preference label="Public farm profile" description="Let the community discover your farm." value={farm?.listed_status ?? false} disabled />
      <Text style={ui.muted}>Public listing is managed by an administrator.</Text>
    </Card>
    <Text style={ui.muted}>Settings preview: edits are not saved. Notification preferences and land area units are not connected yet.</Text>
    <Button label="Save changes" disabled />
  </>;
}
function Preference({ label, description, value, onChange, disabled = false }: {
  label: string; description: string; value: boolean; onChange?: (value: boolean) => void; disabled?: boolean;
}) {
  return <View style={styles.preference}><View style={ui.grow}><Text style={ui.label}>{label}</Text><Text style={[ui.muted, styles.description]}>{description}</Text></View><Switch accessibilityState={{ disabled, checked: value }} accessibilityLabel={label} accessibilityHint={disabled ? 'Managed by an administrator' : 'Preview only; changes are not saved'} value={value} onValueChange={onChange} disabled={disabled} trackColor={{ false: '#E0E0E0', true: '#62A12F' }} thumbColor="#FFFFFF" /></View>;
}
const styles = StyleSheet.create({
  preference: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  description: { marginTop: 6 },
  divider: { height: 1, backgroundColor: '#E0E0E0' },
  select: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  options: { borderWidth: 1, borderColor: '#E0E0E0', borderRadius: 10 },
  option: { minHeight: 48, justifyContent: 'center', padding: 12 },
});
