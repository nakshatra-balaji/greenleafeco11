import { Wundergrow, WundergrowLayout } from '@/constants/theme';
import { US_TIME_ZONES } from '@/constants/us-time-zones';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Card, Field, ui, FarmButton as Button } from '@/components/farm-dashboard-ui';
import { FarmLocationPicker } from '@/components/farm-location-picker';
import { isZipCode, US_STATES } from '@/constants/us-states';
import { useAuth } from '@/hooks/use-auth';
import { useFarmPin } from '@/hooks/use-farm-pin';
import { isAppError, mapError } from '@/services/errors';
import {
  MAX_FARM_DESCRIPTION_LENGTH,
  saveSettings,
  setListed,
  type Farm,
  type FarmSettingsInput,
} from '@/services/farm-service';
import { farmNameError, nameError, optionalEmailError, optionalPhoneError } from '@/utils/account-validation';

function formFrom(farm: Farm | null): FarmSettingsInput {
  return {
    farmName: farm?.farm_name ?? '',
    contactPerson: farm?.contact_person ?? '',
    contactPhone: farm?.contact_phone ?? '',
    contactEmail: farm?.contact_email ?? '',
    street: farm?.address_street ?? '',
    city: farm?.address_city ?? '',
    state: farm?.address_state ?? '',
    zip: farm?.address_zip ?? '',
    description: farm?.description ?? '',
    timeZone: farm?.time_zone ?? undefined,
  };
}

function required(value: string, message: string): string | undefined {
  return value.trim() ? undefined : message;
}

const ADDRESS_FIELDS = ['street', 'city', 'state', 'zip'] as const;

/** Whether the address in the form differs from the farm's saved one, ignoring surrounding spaces as saving does. */
function addressChanged(form: FarmSettingsInput, farm: Farm | null): boolean {
  const saved = formFrom(farm);
  return ADDRESS_FIELDS.some((key) => form[key].trim() !== saved[key].trim());
}

/**
 * Edits the farm's stored details after setup (docs/api.md §6.1): the Contact,
 * Location, and Profile step fields. TODO(design): the wireframe's land area
 * units and notification preferences aren't stored, so they're left out.
 */
export function FarmSettings() {
  const { farm, setFarm } = useAuth();
  const [form, setForm] = useState<FarmSettingsInput>(() => formFrom(farm));
  const [choosingZone, setChoosingZone] = useState(false);
  const [choosingState, setChoosingState] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; action: 'save' | 'listing' } | null>(null);
  const [listingBusy, setListingBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const pin = useFarmPin(setFarm);

  const errors: Partial<Record<keyof FarmSettingsInput, string>> = {
    farmName: farmNameError(form.farmName),
    contactPerson: nameError(form.contactPerson),
    contactPhone: optionalPhoneError(form.contactPhone),
    contactEmail: optionalEmailError(form.contactEmail),
    street: required(form.street, 'Street address is required'),
    city: required(form.city, 'City is required'),
    state: required(form.state, 'State is required'),
    zip: isZipCode(form.zip) ? undefined : 'Enter a 5-digit ZIP or ZIP+4 code.',
    description: form.description.length > MAX_FARM_DESCRIPTION_LENGTH
      ? `Description must be at most ${MAX_FARM_DESCRIPTION_LENGTH} characters`
      : undefined,
  };
  const valid = Object.values(errors).every((message) => !message);
  const changed = (Object.keys(form) as (keyof FarmSettingsInput)[]).some((key) => form[key] !== formFrom(farm)[key]);

  function change(key: keyof FarmSettingsInput, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setSaved(false);
    setError(null);
  }

  async function save() {
    if (!farm || !valid || !changed || busy) return;
    setBusy(true);
    setError(null);
    try {
      const moved = addressChanged(form, farm);
      const updated = await saveSettings(farm.id, form);
      setFarm(updated);
      setForm(formFrom(updated));
      setSaved(true);
      // A new address clears the pin (farm map plan); find the new one.
      if (moved) void pin.locate();
    } catch (caught) {
      setError({ action: 'save', message: (isAppError(caught) ? caught : mapError(caught)).message });
    } finally {
      setBusy(false);
    }
  }

  async function changeListing(listed: boolean) {
    if (!farm?.approval_status || listingBusy || busy) return;
    setListingBusy(true);
    setError(null);
    try { setFarm(await setListed(listed)); }
    catch (caught) { setError({ action: 'listing', message: (isAppError(caught) ? caught : mapError(caught)).message }); }
    finally { setListingBusy(false); }
  }

  // The text fields; the time zone gets its own field (admin plan entry 4.2).
  const field = (key: Exclude<keyof FarmSettingsInput, 'timeZone'>, label: string, extra: Partial<Parameters<typeof Field>[0]> = {}) =>
    <Field label={label} value={form[key]} onChangeText={(value) => change(key, value)} editable={!busy} error={errors[key]} {...extra} />;

  return <>
    <Card>
      <Text accessibilityRole="header" style={ui.subheading}>Farm profile</Text>
      {field('farmName', 'Farm name')}
      {field('contactPerson', 'Contact person')}
      {field('contactPhone', 'Phone', { keyboardType: 'phone-pad' })}
      {field('contactEmail', 'Contact email', { keyboardType: 'email-address' })}
    </Card>
    <Card>
      <Text accessibilityRole="header" style={ui.subheading}>Location</Text>
      {field('street', 'Street address')}
      {field('city', 'City')}
      <View style={ui.field}>
        <Text style={ui.label}>State</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`State: ${form.state || 'not selected'}`} accessibilityState={{ expanded: choosingState, disabled: busy }} disabled={busy} onPress={() => setChoosingState(!choosingState)} style={[ui.input, styles.select, !!errors.state && ui.inputError]}>
          <Text style={form.state ? ui.body : ui.muted}>{form.state || 'Select a state'}</Text><Text style={ui.muted}>⌄</Text>
        </Pressable>
        {choosingState && <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" accessibilityRole="radiogroup" style={styles.options}>
          {US_STATES.map((state) => <Pressable key={state} accessibilityRole="radio" disabled={busy} accessibilityState={{ checked: form.state === state, disabled: busy }} onPress={() => { change('state', state); setChoosingState(false); }} style={styles.option}><Text style={form.state === state ? ui.green : ui.body}>{state}</Text></Pressable>)}
        </ScrollView>}
        {!!errors.state && <Text style={ui.error}>{errors.state}</Text>}
      </View>
      {field('zip', 'ZIP code', { keyboardType: 'numbers-and-punctuation' })}
      {/* api.md §6.25: who sees the street address and contact details. */}
      <Text style={ui.muted}>Your public profile shows only your city and state. Volunteers signed up for your opportunities, and members picking up something they redeemed, also see your street address and contact details so they can find and reach you.</Text>
    </Card>
    {farm && <Card>
      <Text accessibilityRole="header" style={ui.subheading}>Map location</Text>
      {addressChanged(form, farm) && <Text style={ui.muted}>Save your new address first: the pin is for your saved address, and saving a new one finds it again.</Text>}
      <FarmLocationPicker farm={farm} pin={pin} />
    </Card>}
    <Card>
      <Text accessibilityRole="header" style={ui.subheading}>About your farm</Text>
      {field('description', 'Description', { multiline: true, placeholder: 'Tell visitors about your farm...' })}
      <Text style={ui.muted}>{form.description.length} / {MAX_FARM_DESCRIPTION_LENGTH} characters · Optional</Text>
    </Card>
    {/* The frame sets Preferences on the page, with the public profile in its own card. */}
    <View style={styles.section}>
      <Text accessibilityRole="header" style={ui.subheading}>Preferences</Text>
      <View style={ui.field}>
        <Text style={ui.label}>Farm time zone</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Select farm time zone"
          accessibilityState={{ expanded: choosingZone, disabled: busy }}
          disabled={busy} onPress={() => setChoosingZone(!choosingZone)} style={[ui.input, styles.select]}>
          <Text style={ui.body}>{US_TIME_ZONES.find(zone => zone.value === form.timeZone)?.label ?? 'Select a time zone'}</Text>
          <Text style={ui.muted}>⌄</Text>
        </Pressable>
        {choosingZone && <View accessibilityRole="radiogroup" accessibilityLabel="Farm time zone">
          {US_TIME_ZONES.map(zone => <Pressable key={zone.value} accessibilityRole="radio" accessibilityLabel={zone.label}
            accessibilityState={{ checked: form.timeZone === zone.value, disabled: busy }} disabled={busy}
            onPress={() => { change('timeZone', zone.value); setChoosingZone(false); }} style={styles.option}>
            <Text style={form.timeZone === zone.value ? ui.green : ui.body}>{zone.label}</Text>
          </Pressable>)}
        </View>}
      </View>
      {(form.timeZone !== farm?.time_zone || form.state !== farm?.address_state) && <Text accessibilityRole="alert" style={ui.muted}>Changing your time zone keeps existing opportunities at the same instant. Check their displayed times after saving.</Text>}
      <View style={[ui.card, styles.preference]}><View style={[ui.grow, styles.section]}><Text style={ui.body}>Public farm profile</Text><Text style={ui.body}>{farm?.listed_status ? 'Your public farm profile is visible.' : 'Show your farm in community discovery.'}</Text></View>
        <Switch accessibilityLabel="Public farm profile" accessibilityState={{ disabled: !farm?.approval_status || listingBusy || busy, checked: farm?.listed_status ?? false }} value={farm?.listed_status ?? false} disabled={!farm?.approval_status || listingBusy || busy} onValueChange={(value) => void changeListing(value)} />
      </View>
      {!farm?.approval_status && <Text style={ui.muted}>You can list your farm once an administrator approves it.</Text>}
      {listingBusy && <Text accessibilityLiveRegion="polite" style={ui.muted}>Saving visibility…</Text>}
    </View>
    {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={ui.body}>{error.message}</Text>}
    {saved && !changed && <Text accessibilityRole="alert" style={ui.green}>Changes saved.</Text>}
    <Button label={busy ? 'Saving…' : error?.action === 'save' ? 'Retry save' : 'Save changes'} disabled={!changed || !valid || busy || listingBusy} onPress={() => void save()} />
  </>;
}

const styles = StyleSheet.create({
  preference: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  section: { gap: 12 },
  select: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  options: { maxHeight: 240, borderWidth: 1, borderColor: Wundergrow.mist, borderRadius: WundergrowLayout.cardRadius, backgroundColor: Wundergrow.white },
  option: { minHeight: 48, justifyContent: 'center', padding: 12 },
});
