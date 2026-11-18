import { StyleSheet, Text, View } from 'react-native';

import { HomeCard, HomeMutedText } from '@/components/role-home-ui';
import { HomeLayout, Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { FarmAwaitingApproval } from '@/services/admin-service';
import { formatLongDate } from '@/utils/home-format';

type FarmDetails = Omit<FarmAwaitingApproval, 'setupAt'>;

export function AdminFarmDetail({ farm, status }: { farm: FarmDetails; status?: string }) {
  const theme = useTheme();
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
        <Text accessibilityRole="header" style={[Typography.heading5, { color: theme.forest }]}>{farm.name}</Text>
        {locality && <HomeMutedText>{locality}</HomeMutedText>}
        {status && (
          <Text style={[Typography.homeCaption, styles.status, { backgroundColor: theme.mist, color: theme.forest }]}>{status}</Text>
        )}
      </View>
      <HomeCard variant="staff" style={styles.card}>
        {fields.map(([label, value]) => (
          <View key={label} style={styles.field}>
            <Text style={[Typography.homeCaption, { color: theme.gray2 }]}>{label}</Text>
            <Text selectable style={[Typography.homeSmall, { color: theme.forest }]}>{value?.trim() || 'Not provided'}</Text>
          </View>
        ))}
      </HomeCard>
    </>
  );
}

const styles = StyleSheet.create({
  card: { padding: HomeLayout.rowPadding, gap: Spacing.stack, borderRadius: Radii.homeCommunity },
  status: { alignSelf: 'flex-start', borderRadius: Radii.pill, paddingHorizontal: Spacing.two, paddingVertical: Spacing.one },
  field: { gap: HomeLayout.textGap },
});
