import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ui } from '@/components/farm-dashboard-ui';
import { FarmSetupHeader } from '@/components/farm-setup-header';
import { Colors } from '@/constants/theme';

/** Shared pieces of the farm's live evidence screens, in the style of the GLE-138 previews. */
export function EvidenceHeader({ eyebrow, title, onBack }: { eyebrow?: string; title: string; onBack?: () => void }) {
  return <View style={styles.header}>
    <FarmSetupHeader compact />
    <View style={styles.headerText}>
      <View style={[ui.row, styles.eyebrowRow]}>
        <Text style={ui.muted}>{eyebrow}</Text>
        {onBack && <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={styles.back}>
          <Text style={ui.green}>← Back</Text>
        </Pressable>}
      </View>
      <Text accessibilityRole="header" style={ui.heading}>{title}</Text>
    </View>
  </View>;
}

export function EvidenceLink({ label, accessibilityLabel, onPress, disabled = false }: {
  label: string; accessibilityLabel?: string; onPress: () => void; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled }}
    disabled={disabled} onPress={onPress} style={styles.link}>
    <Text style={[styles.linkText, disabled && { color: Colors.light.gray3 }]}>{label}</Text>
  </Pressable>;
}

export function EvidenceNotice({ text }: { text: string }) {
  return <View style={styles.notice}>
    <Text style={styles.info}>ⓘ</Text>
    <Text style={[ui.body, ui.grow]}>{text}</Text>
  </View>;
}

export function formatFileSize(bytes: number | null): string | null {
  if (bytes === null) return null;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** A date such as "Nov 12, 2027", in the device's language. */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

const styles = StyleSheet.create({
  header: { backgroundColor: Colors.light.mist, borderRadius: 24, paddingBottom: 16 },
  headerText: { paddingHorizontal: 12, gap: 4 },
  eyebrowRow: { justifyContent: 'space-between' },
  back: { minHeight: 48, justifyContent: 'center' },
  link: { minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center' },
  linkText: { ...ui.green, fontSize: 15 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: Colors.light.mist, padding: 16, borderRadius: 24 },
  info: { fontSize: 23, color: Colors.light.primary },
});
