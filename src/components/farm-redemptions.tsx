import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, FarmButton, ui } from '@/components/farm-dashboard-ui';
import { Wundergrow } from '@/constants/theme';
import { useFarmRedemptions } from '@/hooks/use-farm-redemptions';
import type { FarmRedemption } from '@/services/token-service';

const when = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** "Dozen eggs × 2" */
function itemLabel(redemption: FarmRedemption): string {
  return redemption.quantity > 1 ? `${redemption.productName} × ${redemption.quantity}` : redemption.productName;
}

/**
 * The farm's redemptions (decided 2026-12-08; api.md §6.23): members redeem a
 * product at once, and the farm marks it handed over when they pick it up.
 * Farms see the member's name, never their balance.
 * TODO(design): not in the prototype; built from the dashboard's own pieces.
 */
export function FarmRedemptions() {
  const { waiting, setWaiting, redemptions, loading, error, hasMore, loadMore, reload, markHandedOver } = useFarmRedemptions();
  const [marking, setMarking] = useState<string | null>(null);
  const [markError, setMarkError] = useState<{ id: string; message: string } | null>(null);

  async function handOver(redemption: FarmRedemption) {
    if (marking) return;
    setMarking(redemption.exchangeId);
    setMarkError(null);
    const message = await markHandedOver(redemption.exchangeId);
    setMarking(null);
    if (message) setMarkError({ id: redemption.exchangeId, message });
  }

  function show(list: boolean) {
    if (list === waiting) return;
    setMarkError(null);
    setWaiting(list);
  }

  return <>
    <Text accessibilityRole="header" style={[ui.heading, styles.section]}>Redemptions</Text>
    <View accessibilityRole="tablist" style={styles.tabs}>
      {[{ label: 'Waiting for pickup', value: true }, { label: 'Handed over', value: false }].map(tab => {
        const selected = tab.value === waiting;
        return <Pressable key={tab.label} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => show(tab.value)}
          style={[ui.chip, styles.tab, selected && styles.selectedTab]}>
          <Text style={ui.chipText}>{tab.label}</Text>
        </Pressable>;
      })}
    </View>

    {error && <Card>
      <Text accessibilityRole="alert" style={ui.error}>{error}</Text>
      <FarmButton compact tone="outline" label="Try again" onPress={reload} />
    </Card>}
    {!error && loading && redemptions.length === 0 && <Card><Text style={ui.muted}>Loading…</Text></Card>}
    {!error && !loading && redemptions.length === 0 && <Card>
      <Text style={ui.body}>{waiting ? 'Nothing waiting for pickup' : 'Nothing handed over yet'}</Text>
      <Text style={ui.muted}>{waiting ? 'When a member redeems one of your products, it shows here until you hand it over.' : 'Redemptions you mark handed over show here.'}</Text>
    </Card>}

    {redemptions.map(redemption => {
      const busy = marking === redemption.exchangeId;
      return <Card key={redemption.exchangeId}>
        <View style={styles.details}>
          <Text style={ui.body}>{itemLabel(redemption)}</Text>
          <Text style={ui.muted}>{redemption.memberName} · Redeemed {when.format(new Date(redemption.createdAt))}</Text>
          {redemption.handedOverAt && <Text style={ui.muted}>Handed over {when.format(new Date(redemption.handedOverAt))}</Text>}
        </View>
        {markError?.id === redemption.exchangeId && <Text accessibilityRole="alert" style={ui.error}>{markError.message}</Text>}
        {!redemption.handedOverAt && <FarmButton compact tone="leaf" label={busy ? 'Saving…' : 'Handed over'}
          accessibilityLabel={`Mark ${itemLabel(redemption)} for ${redemption.memberName} handed over`}
          disabled={marking !== null} onPress={() => void handOver(redemption)} />}
      </Card>;
    })}
    {hasMore && !error && <FarmButton compact tone="outline" label={loading ? 'Loading…' : 'Show more'} disabled={loading} onPress={loadMore} />}
  </>;
}

const styles = StyleSheet.create({
  section: { marginTop: 24 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tab: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  selectedTab: { backgroundColor: Wundergrow.lime, borderColor: Wundergrow.lime },
  details: { gap: 4 },
});
