import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BackLink, ui } from '@/components/farm-dashboard-ui';

/** Shared pieces of the farm's live evidence screens, in the style of the GLE-138 previews. */
export function EvidenceHeader({ eyebrow, title, onBack }: { eyebrow?: string; title: string; onBack?: () => void }) {
  // Figma evidence frames: Back, the H2 title, then the step caption.
  return <View style={styles.header}>
    {onBack && <BackLink onPress={onBack} />}
    <Text accessibilityRole="header" style={ui.title}>{title}</Text>
    {!!eyebrow && <Text style={ui.muted}>{eyebrow}</Text>}
  </View>;
}

export function EvidenceLink({ label, accessibilityLabel, onPress, disabled = false }: {
  label: string; accessibilityLabel?: string; onPress: () => void; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled }}
    disabled={disabled} onPress={onPress} style={styles.link}>
    <Text style={[styles.linkText, disabled && ui.disabledText]}>{label}</Text>
  </Pressable>;
}

export function EvidenceNotice({ text }: { text: string }) {
  // The frames set notes as plain body text.
  return <Text style={ui.body}>{text}</Text>;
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
  header: { gap: 16 },
  link: { minHeight: 48, minWidth: 48, alignItems: 'flex-start', justifyContent: 'center' },
  linkText: ui.link,
});
