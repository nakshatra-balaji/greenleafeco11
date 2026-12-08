import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { BackHandler, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AdminFarmDetail } from '@/components/admin-farm-detail';
import { adminHomeNav } from '@/components/admin-home-nav';
import { ErrorBanner } from '@/components/error-banner';
import { CheckCircleFilledIcon, ChevronLeftSmallIcon } from '@/components/icons';
import { HomeActionButton, HomeCard, HomeMutedText, HomeShell } from '@/components/role-home-ui';
import { HomeLayout, MobileLayout, Sizes, Spacing, Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
import { useFarmsAwaitingApproval } from '@/hooks/use-farms-awaiting-approval';
import { approveFarm, type FarmAwaitingApproval } from '@/services/admin-service';
import { isAppError } from '@/services/errors';
import { formatCount, formatLongDate } from '@/utils/home-format';

export default function FarmApprovalsScreen() {
  const router = useRouter();
  const { queue, reload } = useFarmsAwaitingApproval();
  const [farm, setFarm] = useState<FarmAwaitingApproval | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [approvedName, setApprovedName] = useState<string | null>(null);

  const closeDetail = useCallback(() => {
    setConfirming(false);
    setError(null);
    setFarm(null);
  }, []);

  function cancelConfirmation() {
    if (inFlight.current) return;
    setConfirming(false);
    setError(null);
  }

  useFocusEffect(useCallback(() => {
    if (!farm || Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!inFlight.current) closeDetail();
      return true;
    });
    return () => subscription.remove();
  }, [farm, closeDetail]));

  async function confirmApproval() {
    if (!farm || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setError(null);
    try {
      const approved = await approveFarm(farm.id);
      setApprovedName(approved.name);
      reload();
      closeDetail();
    } catch (failure) {
      setError(isAppError(failure) ? failure.message : 'The farm could not be approved. Try again.');
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  const count = queue.status === 'ready' ? queue.page.farms.length : null;
  const countLabel = count === null ? null :
    `${formatCount(count)}${queue.status === 'ready' && queue.page.nextAfter ? '+' : ''} ${count === 1 ? 'farm' : 'farms'} awaiting approval`;

  const goHome = () => router.dismissTo('/home');
  const nav = adminHomeNav({
    onHome: goHome,
    onCriteria: () => router.replace('/criteria'),
    onAuditLog: () => router.replace('/audit'),
    onUsers: () => router.replace('/users'),
    onMore: () => router.replace('/admin-more'),
  });

  return (
    <HomeShell key={farm?.id ?? 'queue'} variant="staff" name="" pageCaption="Administration" pageTitle={farm ? 'Farm details' : 'Farm approvals'} nav={nav} fixedHeader>
      <Pressable accessibilityRole="button" disabled={saving} style={styles.back} onPress={farm ? closeDetail : goHome}>
        <Text style={[WundergrowType.smallStrong, { color: Wundergrow.forest }]}>{farm ? '← Waiting list' : '← Admin home'}</Text>
      </Pressable>
      {farm ? (
        <>
          <AdminFarmDetail farm={farm} status="Awaiting approval" />
          <HomeActionButton variant="staff" style={styles.action} label="Approve" onPress={() => setConfirming(true)} />
          {confirming && (
            <Modal transparent visible animationType="fade" onRequestClose={cancelConfirmation}>
              <View style={styles.overlay}>
                <ScrollView contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled">
                  <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: Wundergrow.white }]}>
                    <Text accessibilityRole="header" style={[WundergrowType.subheading, { color: Wundergrow.forest }]}>
                      {`Approve ${farm.name}?`}
                    </Text>
                    <HomeMutedText variant="staff">Farm approval can’t be undone.</HomeMutedText>
                    {error && <ErrorBanner message={error} />}
                    <HomeActionButton variant="staff" style={styles.action} label={saving ? 'Approving…' : 'Confirm approval'} onPress={saving ? undefined : () => void confirmApproval()} />
                    <HomeActionButton variant="staff" tone="secondary" label="Cancel" style={styles.action} onPress={saving ? undefined : cancelConfirmation} />
                  </View>
                </ScrollView>
              </View>
            </Modal>
          )}
        </>
      ) : (
        <>
          {approvedName && (
            <View style={[styles.notice, { backgroundColor: Wundergrow.forest }]}>
              <View style={styles.icon}><CheckCircleFilledIcon /></View>
              <View accessibilityLiveRegion="polite" style={styles.grow}>
                <Text style={[WundergrowType.small, { color: Wundergrow.white }]}>{approvedName} was approved.</Text>
                <Text style={[WundergrowType.caption, { color: Wundergrow.white }]}>The farm is now active.</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Dismiss approval message" style={styles.dismiss} onPress={() => setApprovedName(null)}>
                <Text style={[WundergrowType.subheading, { color: Wundergrow.white }]}>×</Text>
              </Pressable>
            </View>
          )}
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={[WundergrowType.subheading, { color: Wundergrow.forest }]}>Farms awaiting approval</Text>
            {countLabel && <HomeMutedText variant="staff">{countLabel}</HomeMutedText>}
          </View>
          {queue.status === 'loading' && <HomeMutedText variant="staff">Loading farms awaiting approval…</HomeMutedText>}
          {queue.status === 'error' && (
            <>
              <ErrorBanner message={queue.message} />
              <HomeActionButton variant="staff" style={styles.action} label="Retry" onPress={reload} />
            </>
          )}
          {queue.status === 'ready' && (
            queue.page.farms.length === 0 ? <HomeMutedText variant="staff">No farms are waiting</HomeMutedText> :
              <View style={styles.list}>
                {queue.page.farms.map(item => (
                  <HomeCard key={item.id} variant="staff" style={styles.listCard}>
                    <Pressable accessibilityRole="button" style={styles.row} onPress={() => {
                      setApprovedName(null);
                      setFarm(item);
                    }}>
                      <View style={styles.grow}>
                        <Text style={[WundergrowType.body, styles.farmName, { color: Wundergrow.forest }]}>{item.name}</Text>
                        <HomeMutedText variant="staff">{[item.address.city, item.address.state].filter(Boolean).join(', ') || 'Location not provided'}</HomeMutedText>
                        <HomeMutedText variant="staff">{`Signed up ${formatLongDate(item.signedUpAt)}`}</HomeMutedText>
                      </View>
                      <View style={styles.chevron}><ChevronLeftSmallIcon /></View>
                    </Pressable>
                  </HomeCard>
                ))}
              </View>
          )}
        </>
      )}
    </HomeShell>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: MobileLayout.minTouchTarget },
  heading: { gap: HomeLayout.itemGap },
  list: { gap: Spacing.three },
  listCard: { borderRadius: WundergrowLayout.cardRadius },
  row: { flexDirection: 'row', alignItems: 'center', padding: HomeLayout.rowPadding, gap: HomeLayout.rowGap },
  farmName: { marginBottom: HomeLayout.textGap },
  grow: { flex: 1, minWidth: 0 },
  chevron: { width: Sizes.homeSmallChevron, height: Sizes.homeSmallChevron, transform: [{ rotate: '180deg' }] },
  overlay: { flex: 1, backgroundColor: Wundergrow.backdrop },
  modalScroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.four },
  dialog: { width: '100%', maxWidth: 420, borderRadius: WundergrowLayout.cardRadius, padding: Spacing.four, gap: Spacing.three },
  action: { minHeight: 56, borderRadius: WundergrowLayout.controlRadius },
  notice: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.rowGap, borderRadius: WundergrowLayout.cardRadius, padding: HomeLayout.cardPadding },
  icon: { width: 24, height: 24 },
  dismiss: { minWidth: MobileLayout.minTouchTarget, minHeight: MobileLayout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
});
