import { StyleSheet, View } from 'react-native';

import { SproutHeroIcon, SproutIcon } from '@/components/icons';
import { ThemedText } from '@/components/themed-text';
import { Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function FarmSetupHeader({ compact = false }: { compact?: boolean } = {}) {
  const theme = useTheme();
  return (
    <View style={[styles.header, compact && { padding: 12 }, { backgroundColor: theme.mist }]}>
      <View style={[styles.logo, compact && { width: 30, height: 30 }, { backgroundColor: theme.white }]}>{compact ? <SproutIcon /> : <SproutHeroIcon />}</View>
      <ThemedText accessibilityRole="header" style={[Typography.homeTitle, styles.name, compact && { fontSize: 18, lineHeight: 24 }, { color: theme.forest }]}>Green Leaf</ThemedText>
      <View style={[styles.tag, { backgroundColor: theme.accent }]}>
        <ThemedText style={[Typography.homeCaption, { color: theme.forest }]}>Farmer</ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 16, borderRadius: 24 },
  logo: { width: 36, height: 36, borderRadius: 100, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, minWidth: 0, flexShrink: 1 },
  tag: { borderRadius: 100, paddingHorizontal: 12, paddingVertical: 6 },
});
