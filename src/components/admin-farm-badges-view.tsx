// A farm's badges for an administrator, opened from a farm account's •••
// menu on the Users tab (admin and volunteering plan entry 9.2; iteration
// plan 4C). Presentation only; data comes from admin-farm-badges.tsx through
// use-admin-farm-badges.ts. Not designed: TODO(design). It follows the Users
// tab's cards, ••• menu, and bottom-sheet confirm steps.

import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { adminHomeNav } from '@/components/admin-home-nav';
import { ActionSheet } from '@/components/admin-users-view';
import { ErrorBanner } from '@/components/error-banner';
import { HomeActionButton, HomeCard, HomeMutedText, HomeShell, HomeTextLink } from '@/components/role-home-ui';
import { ReviewerLayout } from '@/constants/reviewer-layout';
import { HomeLayout, MobileLayout, Radii, Sizes, Typography } from '@/constants/theme';
import type { AdminFarmBadgeEntry } from '@/hooks/use-admin-farm-badges';
import type { HomeData } from '@/hooks/use-role-home-data';
import { useTheme } from '@/hooks/use-theme';
import type { AdminFarmBadge } from '@/services/admin-service';
import { isAppError } from '@/services/errors';
import {
  BADGE_STATUS_LABELS,
  MAX_BADGE_REASON_LENGTH,
  badgeActions,
  badgeDates,
  historyHeading,
  type BadgeAction,
  type BadgeActionKey,
} from '@/utils/admin-farm-badges';

export interface AdminFarmBadgesViewProps {
  farmName: string;
  state: HomeData<AdminFarmBadgeEntry[]>;
  /** Shown after a change works, until dismissed or the next change. */
  notice: string | null;
  onDismissNotice: () => void;
  onRetry: () => void;
  /** Expires or revokes a badge; throws the service's error, which the confirm step shows. */
  onAction: (badge: AdminFarmBadge, action: BadgeActionKey, reason: string) => Promise<void>;
  /** Back to the Users tab, also its tab in the bottom bar. */
  onBack: () => void;
  onHome: () => void;
  onCriteria: () => void;
  onAuditLog: () => void;
  onMore?: () => void;
}

export function AdminFarmBadgesView({
  farmName,
  state,
  notice,
  onDismissNotice,
  onRetry,
  onAction,
  onBack,
  onHome,
  onCriteria,
  onAuditLog,
  onMore,
}: AdminFarmBadgesViewProps) {
  const theme = useTheme();
  const [menuFor, setMenuFor] = useState<AdminFarmBadge | null>(null);
  const [confirming, setConfirming] = useState<{ badge: AdminFarmBadge; action: BadgeAction } | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idle = (handler?: () => void) => (busy ? undefined : handler);
  const nav = adminHomeNav({
    selected: 'Users',
    onHome: idle(onHome),
    onUsers: idle(onBack),
    onCriteria: idle(onCriteria),
    onAuditLog: idle(onAuditLog),
    onMore: idle(onMore),
  });

  function choose(badge: AdminFarmBadge, action: BadgeAction) {
    setMenuFor(null);
    setReason('');
    setError(null);
    setConfirming({ badge, action });
  }

  async function confirm() {
    if (!confirming || busy) return;
    if (!reason.trim()) {
      setError('Give a reason.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onAction(confirming.badge, confirming.action.key, reason.trim());
      setConfirming(null);
    } catch (failure) {
      setError(isAppError(failure) ? failure.message : 'That didn’t work. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <HomeShell variant="staff" name="" pageCaption="Farm badges" pageTitle={farmName} nav={nav} fixedHeader keyboardShouldPersistTaps="handled">
      <HomeTextLink label="‹ Back to users" onPress={idle(onBack)} />
      <HomeMutedText>Expire a badge early or revoke it, with a reason. Either way, the farm must submit evidence again to earn it back.</HomeMutedText>

      {notice && (
        <Pressable accessibilityRole="button" accessibilityLabel={`${notice} Dismiss`} onPress={onDismissNotice}
          style={[styles.notice, { backgroundColor: theme.successTint, borderColor: theme.primary }]}>
          <Text accessibilityLiveRegion="polite" style={[Typography.homeSmall, { color: theme.forest }]}>{notice}</Text>
        </Pressable>
      )}

      <Body state={state} busy={busy} onRetry={onRetry} onOpenMenu={(badge) => { onDismissNotice(); setMenuFor(badge); }} />

      <ActionSheet visible={!!menuFor} title={menuFor ? `${menuFor.badgeType} badge` : ''} description={farmName} onClose={() => setMenuFor(null)}>
        {menuFor && badgeActions(menuFor).map((action) => (
          <Pressable key={action.key} accessibilityRole="button" accessibilityLabel={action.label}
            onPress={() => choose(menuFor, action)}
            style={[styles.option, { borderColor: theme.borderSubtle, backgroundColor: theme.white }]}>
            <Text style={[Typography.homeSmallBold, { color: theme.danger }]}>{action.label}</Text>
          </Pressable>
        ))}
      </ActionSheet>

      <ActionSheet visible={!!confirming} title={confirming?.action.title ?? ''} description={confirming?.action.body ?? ''}
        onClose={busy ? undefined : () => setConfirming(null)}>
        {confirming && (
          <>
            <TextInput
              accessibilityLabel="Reason"
              accessibilityHint="Required. Kept in the badge's history."
              value={reason}
              onChangeText={(text) => { setReason(text); if (error) setError(null); }}
              placeholder="Why is this badge changing?"
              placeholderTextColor={theme.gray3}
              maxLength={MAX_BADGE_REASON_LENGTH}
              multiline
              editable={!busy}
              style={[Typography.homeSmall, styles.reason, { color: theme.forest, borderColor: error ? theme.danger : theme.gray4 }]}
            />
            {error && <ErrorBanner message={error} />}
            <HomeActionButton variant="staff" tone="danger" label={busy ? 'Working…' : confirming.action.button}
              onPress={busy ? undefined : () => void confirm()} />
            <HomeActionButton variant="staff" tone="secondary" label="Cancel" onPress={busy ? undefined : () => setConfirming(null)} />
          </>
        )}
      </ActionSheet>
    </HomeShell>
  );
}

function Body({ state, busy, onRetry, onOpenMenu }: {
  state: HomeData<AdminFarmBadgeEntry[]>;
  busy: boolean;
  onRetry: () => void;
  onOpenMenu: (badge: AdminFarmBadge) => void;
}) {
  const theme = useTheme();

  if (state.status === 'loading' || state.status === 'unavailable') {
    return (
      <View style={styles.list}>
        <HomeMutedText>Loading badges…</HomeMutedText>
        <HomeCard variant="staff" style={styles.card}>
          <View accessible accessibilityLabel="Loading badges" accessibilityState={{ busy: true }}
            style={[styles.skeleton, { backgroundColor: theme.mist }]} />
        </HomeCard>
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <View style={styles.list}>
        <ErrorBanner message={state.message} />
        <HomeActionButton variant="staff" tone="secondary" label="Try again" onPress={onRetry} />
      </View>
    );
  }

  if (state.data.length === 0) {
    return (
      <HomeCard variant="staff" style={styles.card}>
        <Text style={[Typography.homeSmallBold, { color: theme.forest }]}>No badges</Text>
        <HomeMutedText>This farm hasn’t earned a badge yet.</HomeMutedText>
      </HomeCard>
    );
  }

  return (
    <View style={styles.list}>
      {state.data.map((badge) => (
        <BadgeCard key={badge.publicId} badge={badge} busy={busy} onOpenMenu={() => onOpenMenu(badge)} />
      ))}
    </View>
  );
}

function BadgeCard({ badge, busy, onOpenMenu }: { badge: AdminFarmBadgeEntry; busy: boolean; onOpenMenu: () => void }) {
  const theme = useTheme();
  const actions = badgeActions(badge);
  return (
    <View style={[styles.card, styles.badgeCard, { backgroundColor: theme.white, borderColor: badge.status === 'revoked' ? theme.dangerTint : theme.borderSubtle }]}>
      <View style={styles.row}>
        <Text accessibilityRole="header" numberOfLines={1} style={[Typography.homeSmallBold, styles.shrink, { color: theme.gray1 }]}>
          {badge.badgeType}
        </Text>
        <StatusChip status={badge.status} />
      </View>
      <Text style={[Typography.homeCaption, { color: theme.gray2 }]}>{badgeDates(badge)}</Text>
      {/* A revocation from before the history was kept still shows its reason. */}
      {badge.status === 'revoked' && badge.revokedReason && !badge.history.some((change) => change.to === 'revoked') && (
        <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>{`Reason: ${badge.revokedReason}`}</Text>
      )}
      {badge.history.length > 0 && (
        <View style={styles.history}>
          <Text style={[Typography.homeCaption, { color: theme.gray1 }]}>History</Text>
          {badge.history.map((change) => (
            <View key={change.id} accessible style={[styles.change, { borderColor: theme.borderSubtle }]}>
              <Text style={[Typography.homeCaption, { color: theme.gray1 }]}>{historyHeading(change)}</Text>
              <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>{change.reason}</Text>
            </View>
          ))}
        </View>
      )}
      {actions.length > 0 && (
        <View style={styles.actionsRow}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Actions for the ${badge.badgeType} badge`} disabled={busy} onPress={onOpenMenu}
            hitSlop={HomeLayout.textGap} style={[styles.more, { backgroundColor: theme.chipBackground }]}>
            <Text style={[Typography.homeSmallBold, { color: theme.gray2 }]}>•••</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

// TODO(design): the Users tab's chip colours, from the app's tokens.
function StatusChip({ status }: { status: AdminFarmBadge['status'] }) {
  const theme = useTheme();
  const look = {
    valid: { fill: theme.success, text: theme.forest, border: theme.success },
    expired: { fill: theme.warningTint, text: theme.warningText, border: theme.warningBorder },
    revoked: { fill: theme.dangerTint, text: theme.danger, border: theme.dangerTint },
  }[status];
  return (
    <Text style={[Typography.homeCaption, styles.chip, { backgroundColor: look.fill, color: look.text, borderColor: look.border }]}>
      {BADGE_STATUS_LABELS[status]}
    </Text>
  );
}

const styles = StyleSheet.create({
  notice: { padding: 12, borderWidth: Sizes.hairline, borderRadius: 8 },
  list: { gap: HomeLayout.itemGap },
  card: { padding: 14, gap: HomeLayout.rowGap },
  badgeCard: { borderWidth: Sizes.hairline, borderRadius: 8 },
  skeleton: { height: 72, borderRadius: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: HomeLayout.itemGap },
  shrink: { flexShrink: 1 },
  chip: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: Radii.round, borderWidth: Sizes.hairline, overflow: 'hidden' },
  history: { gap: HomeLayout.textGap },
  change: { gap: 2, paddingTop: HomeLayout.textGap, borderTopWidth: Sizes.hairline },
  actionsRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  more: { minWidth: 32, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 6 },
  option: {
    minHeight: MobileLayout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: HomeLayout.queueCardPadding,
    borderWidth: Sizes.hairline,
    borderRadius: ReviewerLayout.cardRadius,
  },
  reason: { minHeight: 88, padding: 12, borderWidth: Sizes.hairline, borderRadius: 8, textAlignVertical: 'top' },
});
