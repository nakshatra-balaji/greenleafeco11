import { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { ui } from '@/components/farm-dashboard-ui';
import { Wundergrow, WundergrowLayout } from '@/constants/theme';

/** The picker's step, in minutes. */
export const TIME_STEP_MINUTES = 5;

// Kept as 24-hour "HH:MM", which the form turns into an instant in the
// farm's time zone; only what's shown is 12-hour.
const TIMES = Array.from({ length: (24 * 60) / TIME_STEP_MINUTES }, (_, index) => {
  const minutes = index * TIME_STEP_MINUTES;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});

/** "09:05" as "9:05 AM", "00:00" as "12:00 AM", "12:30" as "12:30 PM"; anything else as given. */
export function formatTime12(value: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return value;
  const hours = Number(match[1]);
  return `${hours % 12 || 12}:${match[2]} ${hours < 12 ? 'AM' : 'PM'}`;
}

/** A farm-zone wall-clock time; existing off-grid times remain unchanged until selected. */
export function OpportunityTimeSelect({ label, value, onChange, disabled }: {
  label: string; value: string; onChange: (value: string) => void; disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<View>(null);
  const window = useWindowDimensions();
  const [anchor, setAnchor] = useState({ x: 16, y: 16, width: 240, height: 48 });
  const menuHeight = Math.min(240, window.height - 32);
  const top = anchor.y + anchor.height + 4 + menuHeight <= window.height - 8
    ? anchor.y + anchor.height + 4
    : Math.max(8, anchor.y - menuHeight - 4);
  const width = Math.min(anchor.width, window.width - 16);
  function toggle() {
    if (open) { setOpen(false); return; }
    trigger.current?.measureInWindow((x, y, measuredWidth, height) => {
      setAnchor({ x, y, width: measuredWidth, height });
    });
    setOpen(true);
  }
  return <View style={ui.field}>
    <Text style={ui.label}>{label}</Text>
    <Pressable ref={trigger} accessibilityRole="button" accessibilityLabel={label} accessibilityValue={{ text: value ? formatTime12(value) : 'Select time' }} accessibilityState={{ expanded: open && !disabled, disabled }} disabled={disabled}
      onPress={toggle} style={[ui.input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
      <Text style={value ? ui.body : ui.muted}>{value ? formatTime12(value) : 'Select time'}</Text><Text style={ui.muted}>⌄</Text>
    </Pressable>
    {open && !disabled && <Modal transparent visible animationType="none" onRequestClose={() => setOpen(false)}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Close ${label} time options`} onPress={() => setOpen(false)} style={StyleSheet.absoluteFill} />
      <View style={{ position: 'absolute', top, left: Math.max(8, Math.min(anchor.x, window.width - width - 8)), width, height: menuHeight, borderRadius: WundergrowLayout.cardRadius, backgroundColor: Wundergrow.white, borderWidth: 1, borderColor: Wundergrow.mist, overflow: 'hidden', elevation: 8, shadowColor: Wundergrow.navShadow, shadowOpacity: 1, shadowRadius: WundergrowLayout.navShadowRadius, shadowOffset: { width: 0, height: WundergrowLayout.navShadowOffsetY } }}>
      <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" accessibilityRole="radiogroup" accessibilityLabel={`${label} time options`} style={{ flex: 1 }} contentOffset={{ x: 0, y: Math.max(0, TIMES.indexOf(value)) * 48 }}>
      {TIMES.map(time => <Pressable key={time} accessibilityRole="radio" accessibilityLabel={`${label} ${formatTime12(time)}`} accessibilityState={{ checked: value === time }}
        onPress={() => { onChange(time); setOpen(false); }} style={{ minHeight: 48, justifyContent: 'center', padding: 12 }}>
        <Text style={value === time ? ui.green : ui.body}>{value === time ? '✓ ' : ''}{formatTime12(time)}</Text>
      </Pressable>)}
    </ScrollView>
      </View>
    </Modal>}
  </View>;
}
