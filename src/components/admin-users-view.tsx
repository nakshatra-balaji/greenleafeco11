// The administrator's Users tab (Figma admin-user-management; admin and
// volunteering plan entries 8.2 and 8.5). Presentation only; data comes from
// users.tsx through use-admin-users.ts. Follows the app's admin tabs and the
// audit log's search, filters, and Load more, rather than the frame's top tabs
// and numbered pages.

// TODO(design): the guide has no tints or info color; status fills use the nearest token (light mist, warning, error, leaf).
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { adminHomeNav } from '@/components/admin-home-nav';
import { ErrorBanner } from '@/components/error-banner';
import { FarmSearchIcon, FilterChevronDownIcon } from '@/components/icons';
import { ReviewQueueSheet } from '@/components/review-queue-sheet';
import { HomeActionButton, HomeCard, HomeMutedText, HomeShell } from '@/components/role-home-ui';
import { ReviewerLayout } from '@/constants/reviewer-layout';
import { HomeLayout, MobileLayout, Sizes, Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
import type { AdminUsersFilters, AdminUsersState } from '@/hooks/use-admin-users';
import { MAX_USER_SEARCH_LENGTH, type AdminUser, type UserRole, type UserStatus } from '@/services/admin-service';
import { isAppError } from '@/services/errors';
import {
  USER_ROLE_LABELS,
  USER_ROLE_OPTIONS,
  USER_STATUS_LABELS,
  USER_STATUS_OPTIONS,
  userActions,
  type UserAction,
  type UserActionKey,
} from '@/utils/admin-users';

export interface AdminUsersViewProps {
  filters: AdminUsersFilters;
  state: AdminUsersState;
  /** Shown after an action works, until dismissed or the next action. */
  notice: string | null;
  onDismissNotice: () => void;
  onRoleChange: (role: AdminUsersFilters['role']) => void;
  onStatusChange: (status: AdminUsersFilters['status']) => void;
  onQueryChange: (query: string) => void;
  onRetry: () => void;
  onLoadMore: () => void;
  onInvite: () => void;
  /** Runs an action; throws the service's error, which the screen shows. */
  onAction: (user: AdminUser, action: UserActionKey) => Promise<void>;
  /** Opens a farm account's badges, from its ••• menu (entry 9.2). */
  onOpenBadges?: (user: AdminUser) => void;
  onHome: () => void;
  onCriteria: () => void;
  onAuditLog: () => void;
  onMore?: () => void;
}

export function AdminUsersView({
  filters,
  state,
  notice,
  onDismissNotice,
  onRoleChange,
  onStatusChange,
  onQueryChange,
  onRetry,
  onLoadMore,
  onInvite,
  onAction,
  onOpenBadges,
  onHome,
  onCriteria,
  onAuditLog,
  onMore,
}: AdminUsersViewProps) {
  const [sheet, setSheet] = useState<'role' | 'status' | null>(null);
  const [menuFor, setMenuFor] = useState<AdminUser | null>(null);
  const [confirming, setConfirming] = useState<{ user: AdminUser; action: UserAction } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const nav = adminHomeNav({ selected: 'Users', onHome: busy ? undefined : onHome, onCriteria: busy ? undefined : onCriteria, onAuditLog: busy ? undefined : onAuditLog, onMore: busy ? undefined : onMore });
  const roleLabel = filters.role === 'all' ? 'All roles' : USER_ROLE_LABELS[filters.role];
  const statusLabel = filters.status === 'all' ? 'All statuses' : USER_STATUS_LABELS[filters.status];
  const filtered = filters.role !== 'all' || filters.status !== 'all' || filters.query.trim() !== '';

  async function run(user: AdminUser, action: UserAction) {
    if (busy || action.key === 'badges') return;
    setBusy(true);
    setError(null);
    setActionError(null);
    try {
      await onAction(user, action.key);
      setConfirming(null);
      setMenuFor(null);
    } catch (failure) {
      const message = isAppError(failure) ? failure.message : 'That didn’t work. Please try again.';
      // A confirm step shows its own error; re-sending shows it on the tab.
      if (action.confirm) setError(message);
      else {
        setMenuFor(null);
        setActionError(message);
      }
    } finally {
      setBusy(false);
    }
  }

  function choose(user: AdminUser, action: UserAction) {
    onDismissNotice();
    if (action.key === 'badges') {
      setMenuFor(null);
      onOpenBadges?.(user);
    } else if (action.confirm) {
      setMenuFor(null);
      setError(null);
      setConfirming({ user, action });
    } else {
      void run(user, action);
    }
  }

  return (
    <HomeShell variant="staff" name="" pageCaption="Administration" pageTitle="Users" nav={nav} fixedHeader keyboardShouldPersistTaps="handled">
      <HomeMutedText variant="staff">Find, invite, and manage everyone in the program.</HomeMutedText>
      <HomeActionButton variant="staff" label="+ Invite user" onPress={busy ? undefined : onInvite} />

      <View style={[styles.search, { backgroundColor: Wundergrow.white, borderColor: Wundergrow.mist }]}>
        <View style={styles.searchIcon}>
          <FarmSearchIcon />
        </View>
        <TextInput
          accessibilityLabel="Search users"
          accessibilityHint="Finds people by name, farm, or email"
          value={filters.query}
          onChangeText={onQueryChange}
          placeholder="Search by name or email..."
          placeholderTextColor={Wundergrow.darkGray}
          maxLength={MAX_USER_SEARCH_LENGTH}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          style={[WundergrowType.small, styles.searchInput, { color: Wundergrow.forest }]}
        />
      </View>

      <View style={styles.filterRow}>
        <FilterPill label={roleLabel} accessibilityLabel={`Role: ${roleLabel}`} onPress={() => setSheet('role')} />
        <FilterPill label={statusLabel} accessibilityLabel={`Status: ${statusLabel}`} onPress={() => setSheet('status')} />
      </View>

      {notice && (
        <Pressable accessibilityRole="button" accessibilityLabel={`${notice} Dismiss`} onPress={onDismissNotice}
          style={[styles.notice, { backgroundColor: Wundergrow.lightMist, borderColor: Wundergrow.leaf }]}>
          <Text accessibilityLiveRegion="polite" style={[WundergrowType.small, { color: Wundergrow.forest }]}>{notice}</Text>
        </Pressable>
      )}
      {actionError && <ErrorBanner message={actionError} />}

      <Body state={state} filtered={filtered} busy={busy} onRetry={onRetry} onLoadMore={onLoadMore}
        onOpenMenu={(user) => { onDismissNotice(); setActionError(null); setMenuFor(user); }} />

      <ReviewQueueSheet<AdminUsersFilters['role']>
        visible={sheet === 'role'}
        title="Role"
        description="Show one role, or every role."
        options={USER_ROLE_OPTIONS}
        selected={filters.role}
        onSelect={(role) => { onRoleChange(role); setSheet(null); }}
        onClose={() => setSheet(null)}
      />
      <ReviewQueueSheet<AdminUsersFilters['status']>
        visible={sheet === 'status'}
        title="Status"
        description="Show one status, or every status."
        options={USER_STATUS_OPTIONS}
        selected={filters.status}
        onSelect={(status) => { onStatusChange(status); setSheet(null); }}
        onClose={() => setSheet(null)}
      />

      {/* TODO(design): the frame's ••• menu and its confirm steps aren't designed; these follow the app's bottom sheets. */}
      <ActionSheet visible={!!menuFor} title={menuFor?.name ?? ''} description={menuFor?.email ?? ''} onClose={() => setMenuFor(null)}>
        {menuFor && userActions(menuFor).map((action) => (
          <Pressable key={action.key} accessibilityRole="button" accessibilityLabel={action.label} disabled={busy}
            onPress={() => choose(menuFor, action)}
            style={[styles.option, { borderColor: Wundergrow.mist, backgroundColor: Wundergrow.white }]}>
            <Text style={[WundergrowType.smallStrong, { color: action.key === 'revoke' || action.key === 'access_off' ? Wundergrow.error : Wundergrow.forest }]}>
              {busy && action.key === 'resend' ? 'Sending…' : action.label}
            </Text>
          </Pressable>
        ))}
      </ActionSheet>

      <ActionSheet visible={!!confirming} title={confirming?.action.confirm?.title ?? ''} description={confirming?.action.confirm?.body ?? ''}
        onClose={busy ? undefined : () => setConfirming(null)}>
        {error && <ErrorBanner message={error} />}
        {confirming && (
          <>
            <HomeActionButton variant="staff" tone={confirming.action.key === 'access_on' ? 'primary' : 'danger'}
              label={busy ? 'Working…' : confirming.action.confirm?.button ?? 'Confirm'}
              onPress={busy ? undefined : () => void run(confirming.user, confirming.action)} />
            <HomeActionButton variant="staff" tone="secondary" label="Cancel" onPress={busy ? undefined : () => setConfirming(null)} />
          </>
        )}
      </ActionSheet>
    </HomeShell>
  );
}

function Body({
  state,
  filtered,
  busy,
  onRetry,
  onLoadMore,
  onOpenMenu,
}: {
  state: AdminUsersState;
  filtered: boolean;
  busy: boolean;
  onRetry: () => void;
  onLoadMore: () => void;
  onOpenMenu: (user: AdminUser) => void;
}) {

  if (state.status === 'loading') {
    return (
      <View style={styles.list}>
        <HomeMutedText variant="staff">Loading users…</HomeMutedText>
        {[0, 1, 2].map((key) => (
          <HomeCard key={key} variant="staff" style={styles.card}>
            <View accessible accessibilityLabel="Loading user" accessibilityState={{ busy: true }}
              style={[styles.skeleton, { backgroundColor: Wundergrow.lightMist }]} />
          </HomeCard>
        ))}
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

  if (state.users.length === 0) {
    return (
      <HomeCard variant="staff" style={styles.card}>
        <Text style={[WundergrowType.smallStrong, { color: Wundergrow.forest }]}>No users</Text>
        <HomeMutedText variant="staff">{filtered ? 'Nobody matches these filters. Try another role, status, or search.' : 'Nobody has joined yet.'}</HomeMutedText>
      </HomeCard>
    );
  }

  return (
    <View style={styles.list}>
      {state.users.map((user) => (
        <UserCard key={user.id} user={user} busy={busy} onOpenMenu={() => onOpenMenu(user)} />
      ))}
      <View style={styles.pagination}>
        <Text accessibilityLiveRegion="polite" style={[WundergrowType.caption, styles.center, { color: Wundergrow.darkGray }]}>
          {`Showing 1–${state.users.length} of ${state.total} ${state.total === 1 ? 'user' : 'users'}`}
        </Text>
        {state.loadMoreError && <ErrorBanner message={state.loadMoreError} />}
        {state.nextAfter && (
          <HomeActionButton variant="staff" tone="secondary"
            label={state.loadingMore ? 'Loading…' : state.loadMoreError ? 'Try again' : 'Load more'}
            onPress={state.loadingMore ? undefined : onLoadMore} style={styles.loadMore} />
        )}
      </View>
    </View>
  );
}

function UserCard({ user, busy, onOpenMenu }: { user: AdminUser; busy: boolean; onOpenMenu: () => void }) {
  const actions = userActions(user);
  const role = USER_ROLE_LABELS[user.role];
  const status = USER_STATUS_LABELS[user.status];
  const highlighted = user.status === 'revoked' || user.status === 'disabled';
  return (
    <View
      accessible={actions.length === 0}
      accessibilityLabel={[user.name, user.farmName ? `contact ${user.personName}` : '', user.email, role, status].filter(Boolean).join(', ')}
      style={[styles.card, styles.userCard, { backgroundColor: Wundergrow.white, borderColor: highlighted ? Wundergrow.error : Wundergrow.mist }]}
    >
      <View style={styles.cardHeader}>
        <Text numberOfLines={1} style={[WundergrowType.smallStrong, styles.shrink, { color: Wundergrow.forest }]}>{user.name}</Text>
        <StatusChip status={user.status} />
      </View>
      {user.farmName && <Text numberOfLines={1} style={[WundergrowType.caption, { color: Wundergrow.darkGray }]}>{`Contact: ${user.personName}`}</Text>}
      <Text numberOfLines={1} style={[WundergrowType.caption, { color: Wundergrow.darkGray }]}>{user.email}</Text>
      <View style={styles.cardHeader}>
        <RoleChip role={user.role} />
        {actions.length > 0 && (
          <Pressable accessibilityRole="button" accessibilityLabel={`Actions for ${user.name}`} disabled={busy} onPress={onOpenMenu}
            hitSlop={HomeLayout.textGap} style={[styles.more, { backgroundColor: Wundergrow.lightMist }]}>
            <Text style={[WundergrowType.smallStrong, { color: Wundergrow.darkGray }]}>•••</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

// TODO(design): the frame's chip colours, from the app's tokens.
function StatusChip({ status }: { status: UserStatus }) {
  const look: Record<UserStatus, { fill: string; text: string; border?: string }> = {
    active: { fill: Wundergrow.success, text: Wundergrow.forest },
    disabled: { fill: Wundergrow.lightMist, text: Wundergrow.forest },
    invited: { fill: Wundergrow.white, text: Wundergrow.leaf, border: Wundergrow.leaf },
    invitation_expired: { fill: Wundergrow.warning, text: Wundergrow.forest, border: Wundergrow.warning },
    revoked: { fill: Wundergrow.lightMist, text: Wundergrow.error, border: Wundergrow.error },
  };
  const { fill, text, border } = look[status];
  return (
    <Text style={[WundergrowType.caption, styles.chip, { backgroundColor: fill, color: text, borderColor: border ?? fill }]}>
      {USER_STATUS_LABELS[status]}
    </Text>
  );
}

function RoleChip({ role }: { role: UserRole }) {
  const look: Record<UserRole, { fill: string; text: string }> = {
    farm: { fill: Wundergrow.lightMist, text: Wundergrow.forest },
    community_member: { fill: Wundergrow.lightMist, text: Wundergrow.forest },
    reviewer: { fill: Wundergrow.warning, text: Wundergrow.forest },
    admin: { fill: Wundergrow.lightMist, text: Wundergrow.leaf },
  };
  return (
    <Text style={[WundergrowType.caption, styles.roleChip, { backgroundColor: look[role].fill, color: look[role].text }]}>
      {USER_ROLE_LABELS[role]}
    </Text>
  );
}

function FilterPill({ label, accessibilityLabel, onPress }: { label: string; accessibilityLabel: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress}
      // The pill is 36px tall; the hit area reaches the 44px minimum (ui-spec §5).
      hitSlop={HomeLayout.textGap}
      style={[styles.pill, { backgroundColor: Wundergrow.white, borderColor: Wundergrow.mist }]}>
      <Text style={[WundergrowType.small, { color: Wundergrow.forest }]}>{label}</Text>
      <View style={styles.pillIcon}>
        <FilterChevronDownIcon />
      </View>
    </Pressable>
  );
}

/** A bottom sheet with a title, a sentence, and whatever goes in it, as the app's other sheets look. Also the farm badges page's. */
export function ActionSheet({ visible, title, description, onClose, children }: {
  visible: boolean;
  title: string;
  description: string;
  onClose?: () => void;
  children: ReactNode;
}) {
  return (
    // onRequestClose handles Android back and Escape on web (ui-spec §5).
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose ?? (() => undefined)}>
      <View style={styles.overlay}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" disabled={!onClose} onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: Wundergrow.backdrop }]} />
        <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: Wundergrow.white }]}>
          <View style={[styles.handle, { backgroundColor: Wundergrow.lightMist }]} />
          <Text accessibilityRole="header" style={[WundergrowType.subheading, { color: Wundergrow.forest }]}>{title}</Text>
          <Text style={[WundergrowType.small, { color: Wundergrow.darkGray }]}>{description}</Text>
          <View style={styles.options}>{children}</View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HomeLayout.itemGap,
    height: Sizes.searchField,
    paddingHorizontal: 12,
    borderWidth: Sizes.hairline,
    borderRadius: WundergrowLayout.controlRadius,
  },
  searchIcon: { width: Sizes.homeIcon, height: Sizes.homeIcon },
  searchInput: { flex: 1, minWidth: 0, height: '100%' },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HomeLayout.itemGap,
    paddingHorizontal: HomeLayout.chipPaddingX,
    paddingVertical: HomeLayout.chipPaddingY,
    borderWidth: Sizes.hairline,
    borderRadius: WundergrowLayout.controlRadius,
  },
  pillIcon: { width: Sizes.filterChipIcon, height: Sizes.filterChipIcon },
  notice: { padding: 12, borderWidth: Sizes.hairline, borderRadius: 8 },
  list: { gap: HomeLayout.itemGap },
  card: { padding: 14, gap: HomeLayout.rowGap },
  userCard: { borderWidth: Sizes.hairline, borderRadius: 8 },
  skeleton: { height: 72, borderRadius: 8 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: HomeLayout.itemGap },
  shrink: { flexShrink: 1 },
  chip: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: WundergrowLayout.controlRadius, borderWidth: Sizes.hairline, overflow: 'hidden' },
  roleChip: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, overflow: 'hidden', alignSelf: 'flex-start' },
  more: { minWidth: 32, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 6 },
  pagination: { alignItems: 'center', gap: 12, paddingTop: HomeLayout.itemGap, paddingBottom: 16 },
  center: { textAlign: 'center' },
  loadMore: { width: 160 },
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    width: '100%',
    maxWidth: MobileLayout.contentWidth,
    borderTopLeftRadius: ReviewerLayout.cardRadius,
    borderTopRightRadius: ReviewerLayout.cardRadius,
    padding: HomeLayout.sheetPadding,
    gap: HomeLayout.queueGap,
  },
  handle: { alignSelf: 'center', width: Sizes.sheetHandleWidth, height: Sizes.sheetHandleHeight, borderRadius: Sizes.sheetHandleHeight },
  options: { gap: HomeLayout.itemGap },
  option: {
    minHeight: MobileLayout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: HomeLayout.queueCardPadding,
    borderWidth: Sizes.hairline,
    borderRadius: ReviewerLayout.cardRadius,
  },
});
