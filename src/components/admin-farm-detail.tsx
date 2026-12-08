import { StyleSheet, Text, View } from 'react-native';

import { HomeCard, HomeMutedText } from '@/components/role-home-ui';
import { HomeLayout, Spacing, Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
import type { FarmAwaitingApproval } from '@/services/admin-service';
import { formatLongDate } from '@/utils/home-format';

type FarmDetails = Omit<FarmAwaitingApproval, 'setupAt'>;

export function AdminFarmDetail({ farm, status }: { farm: FarmDetails; status?: string }) {
  const { street, city, state, zip } = farm.address;
  const locality = [city, state].filter(Boolean).join(', ');
  const address = [street, [locality, zip].filter(Boolean).join(' ')].filter(Boolean).join('\n');
  const fields = [
    ['Contact person', farm.contactPerson],
    ['Phone', farm.contactPhone],
    ['Email', farm.contactEmail],
    ['Full address', address],
    ['Bio', farm.description],
    ['Sign-up date', formatLongDate(farm.signedUpAt)],
  ];

  return (
    <>
      <View style={styles.field}>
        <Text accessibilityRole="header" style={[WundergrowType.subheading, { color: Wundergrow.forest }]}>{farm.name}</Text>
        {locality && <HomeMutedText variant="staff">{locality}</HomeMutedText>}
        {status && (
          <Text style={[WundergrowType.caption, styles.status, { backgroundColor: Wundergrow.lightMist, color: Wundergrow.forest }]}>{status}</Text>
        )}
      </View>
      <HomeCard variant="staff" style={styles.card}>
        {fields.map(([label, value]) => (
          <View key={label} style={styles.field}>
            <Text style={[WundergrowType.caption, { color: Wundergrow.darkGray }]}>{label}</Text>
            <Text selectable style={[WundergrowType.small, { color: Wundergrow.forest }]}>{value?.trim() || 'Not provided'}</Text>
          </View>
        ))}
      </HomeCard>
    </>
  );
}

const styles = StyleSheet.create({
  card: { padding: HomeLayout.rowPadding, gap: Spacing.stack, borderRadius: WundergrowLayout.cardRadius },
  status: { alignSelf: 'flex-start', borderRadius: WundergrowLayout.controlRadius, paddingHorizontal: Spacing.two, paddingVertical: Spacing.one },
  field: { gap: HomeLayout.textGap },
});
