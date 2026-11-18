// The administrator's Audit log tab (Figma audit-log; audit log plan step 3).
// Presentation only; data comes from audit.tsx through use-audit-log.ts.
// Follows the app's admin tabs rather than the frame's older top tab bar.

import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ErrorBanner } from '@/components/error-banner';
import {
  FarmSearchIcon,
  FilterChevronDownIcon,
  NavAuditIcon,
  NavCriteriaBadgeIcon,
  NavHomeIcon,
  NavMoreIcon,
  NavUsersIcon,
} from '@/components/icons';
import { ReviewQueueSheet } from '@/components/review-queue-sheet';
import { HomeActionButton, HomeCard, HomeMutedText, HomeShell } from '@/components/role-home-ui';
import {
  AUDIT_DATE_RANGES,
  AUDIT_EVENT_DOTS,
  auditDateRangeLabel,
  type AuditDateRange,
} from '@/constants/audit-events';
import { HomeLayout, Radii, Sizes, Typography } from '@/constants/theme';
import type { AuditLogFilters, AuditLogState } from '@/hooks/use-audit-log';
import { useTheme } from '@/hooks/use-theme';
import {
  AUDIT_EVENT_TYPE_LABELS,
  AUDIT_EVENT_TYPES,
  AUDIT_SEARCH_MAX_LENGTH,
  type AuditEvent,
  type AuditEventType,
} from '@/services/audit-service';
import { auditActorName, auditContextLine, formatAuditCardTime } from '@/utils/audit-format';

const TYPE_OPTIONS: { value: AuditLogFilters['type']; label: string }[] = [
  { value: 'all', label: 'All types' },
  ...AUDIT_EVENT_TYPES.map((type) => ({ value: type, label: AUDIT_EVENT_TYPE_LABELS[type] })),
];

export interface AdminAuditLogViewProps {
  filters: AuditLogFilters;
  state: AuditLogState;
  onTypeChange: (type: AuditLogFilters['type']) => void;
  onRangeChange: (range: AuditDateRange) => void;
  onQueryChange: (query: string) => void;
  onRetry: () => void;
  onLoadMore: () => void;
  onOpenEvent: (eventId: string) => void;
  onHome: () => void;
  onCriteria: () => void;
  onUsers?: () => void;
}

export function AdminAuditLogView({
  filters,
  state,
  onTypeChange,
  onRangeChange,
  onQueryChange,
  onRetry,
  onLoadMore,
  onOpenEvent,
  onHome,
  onCriteria,
  onUsers,
}: AdminAuditLogViewProps) {
  const theme = useTheme();
  const [sheet, setSheet] = useState<'type' | 'range' | null>(null);
  const nav = [
    { label: 'Home', icon: <NavHomeIcon />, onPress: onHome },
    { label: 'Users', icon: <NavUsersIcon />, onPress: onUsers },
    { label: 'Criteria', icon: <NavCriteriaBadgeIcon />, onPress: onCriteria },
    { label: 'Audit log', icon: <NavAuditIcon />, selected: true },
    { label: 'More', icon: <NavMoreIcon /> },
  ];
  const typeLabel = filters.type === 'all' ? 'All types' : AUDIT_EVENT_TYPE_LABELS[filters.type];
  const rangeLabel = auditDateRangeLabel(filters.range);
  const filtered = filters.type !== 'all' || filters.query.trim() !== '';

  return (
    <HomeShell variant="staff" name="" pageTitle="Audit log" nav={nav} fixedHeader>
      <View style={[styles.search, { backgroundColor: theme.white, borderColor: theme.gray4 }]}>
        <View style={styles.searchIcon}>
          <FarmSearchIcon />
        </View>
        <TextInput
          accessibilityLabel="Search the audit log"
          accessibilityHint="Finds events by the person who acted, what it's about, its farm, or its volunteer"
          value={filters.query}
          onChangeText={onQueryChange}
          placeholder="Search by name..."
          placeholderTextColor={theme.gray3}
          maxLength={AUDIT_SEARCH_MAX_LENGTH}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          style={[Typography.homeSmall, styles.searchInput, { color: theme.forest }]}
        />
      </View>

      <View style={styles.filterRow}>
        <FilterPill label={typeLabel} accessibilityLabel={`Event type: ${typeLabel}`} onPress={() => setSheet('type')} />
        <FilterPill label={rangeLabel} accessibilityLabel={`Date range: ${rangeLabel}`} onPress={() => setSheet('range')} />
      </View>

      <Body state={state} filtered={filtered} onRetry={onRetry} onLoadMore={onLoadMore} onOpenEvent={onOpenEvent} />

      <ReviewQueueSheet<AuditLogFilters['type']>
        visible={sheet === 'type'}
        title="Event type"
        description="Show one type of event, or every type."
        options={TYPE_OPTIONS}
        selected={filters.type}
        onSelect={(type) => {
          onTypeChange(type);
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
      <ReviewQueueSheet<AuditDateRange>
        visible={sheet === 'range'}
        title="Date range"
        description="Show events from this period."
        options={AUDIT_DATE_RANGES.map((range) => ({ value: range.key, label: range.label }))}
        selected={filters.range}
        onSelect={(range) => {
          onRangeChange(range);
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
    </HomeShell>
  );
}

function Body({
  state,
  filtered,
  onRetry,
  onLoadMore,
  onOpenEvent,
}: {
  state: AuditLogState;
  filtered: boolean;
  onRetry: () => void;
  onLoadMore: () => void;
  onOpenEvent: (eventId: string) => void;
}) {
  const theme = useTheme();

  if (state.status === 'loading') {
    return (
      <View style={styles.list}>
        <HomeMutedText>Loading events…</HomeMutedText>
        {[0, 1, 2].map((key) => (
          <HomeCard key={key} variant="staff" style={styles.card}>
            <View
              accessible
              accessibilityLabel="Loading event"
              accessibilityState={{ busy: true }}
              style={[styles.skeleton, { backgroundColor: theme.mist }]}
            />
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

  if (state.events.length === 0) {
    return (
      <HomeCard variant="staff" style={styles.card}>
        <Text style={[Typography.homeSmallBold, { color: theme.forest }]}>No events</Text>
        <HomeMutedText>
          {filtered ? 'Nothing matches these filters. Try another type, date range, or search.' : 'Nothing happened in this date range.'}
        </HomeMutedText>
      </HomeCard>
    );
  }

  return (
    <View style={styles.list}>
      {state.events.map((event) => (
        <EventCard key={event.id} event={event} onPress={() => onOpenEvent(event.id)} />
      ))}
      <View style={styles.pagination}>
        <Text accessibilityLiveRegion="polite" style={[Typography.homeCaption, styles.center, { color: theme.gray2 }]}>
          {`Showing 1–${state.events.length} of ${state.total} ${state.total === 1 ? 'event' : 'events'}`}
        </Text>
        {state.loadMoreError && <ErrorBanner message={state.loadMoreError} />}
        {state.nextAfter && (
          <HomeActionButton
            variant="staff"
            tone="secondary"
            label={state.loadingMore ? 'Loading…' : state.loadMoreError ? 'Try again' : 'Load more'}
            onPress={state.loadingMore ? undefined : onLoadMore}
            style={styles.loadMore}
          />
        )}
      </View>
    </View>
  );
}

/** The type's dot: filled for the design's four types, a ring for the type paired with each. */
export function AuditTypeDot({ type }: { type: AuditEventType }) {
  const dot = AUDIT_EVENT_DOTS[type];
  return (
    <View
      style={[
        styles.dot,
        dot.ring ? { borderWidth: 2, borderColor: dot.color } : { backgroundColor: dot.color },
      ]}
    />
  );
}

function EventCard({ event, onPress }: { event: AuditEvent; onPress: () => void }) {
  const theme = useTheme();
  const typeLabel = AUDIT_EVENT_TYPE_LABELS[event.type];
  const actor = auditActorName(event.performedBy);
  const context = auditContextLine(event);
  const time = formatAuditCardTime(event.occurredAt);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[typeLabel, `${event.title} by ${actor}`, context, time].filter(Boolean).join(', ')}
      accessibilityHint="Opens the event's details"
      onPress={onPress}
      style={[styles.card, styles.eventCard, { backgroundColor: theme.white, borderColor: theme.borderSubtle }]}
    >
      <View style={styles.cardHeader}>
        <View style={styles.type}>
          <AuditTypeDot type={event.type} />
          <Text numberOfLines={1} style={[Typography.homeSmallBold, styles.shrink, { color: theme.gray3 }]}>{typeLabel}</Text>
        </View>
        <Text style={[Typography.monoCaption, { color: theme.gray3 }]}>{time}</Text>
      </View>
      <Text style={[Typography.homeSmall, { color: theme.gray1 }]}>
        <Text style={Typography.homeSmallBold}>{actor}</Text>
        {` · ${event.title}`}
      </Text>
      {context !== '' && (
        <Text numberOfLines={1} style={[Typography.homeSmall, { color: theme.gray3 }]}>{context}</Text>
      )}
    </Pressable>
  );
}

function FilterPill({ label, accessibilityLabel, onPress }: { label: string; accessibilityLabel: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      // The pill is 36px tall; the hit area reaches the 44px minimum (ui-spec §5).
      hitSlop={HomeLayout.textGap}
      style={[styles.pill, { backgroundColor: theme.white, borderColor: theme.gray4 }]}
    >
      <Text style={[Typography.homeSmall, { color: theme.gray1 }]}>{label}</Text>
      <View style={styles.pillIcon}>
        <FilterChevronDownIcon />
      </View>
    </Pressable>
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
    borderRadius: Radii.round,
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
    borderRadius: Radii.round,
  },
  pillIcon: { width: Sizes.filterChipIcon, height: Sizes.filterChipIcon },
  list: { gap: HomeLayout.itemGap },
  card: { padding: 14, gap: HomeLayout.rowGap },
  eventCard: { borderWidth: Sizes.hairline, borderRadius: 8 },
  skeleton: { height: 64, borderRadius: 8 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: HomeLayout.itemGap },
  type: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  shrink: { flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  pagination: { alignItems: 'center', gap: 12, paddingTop: HomeLayout.itemGap, paddingBottom: 16 },
  center: { textAlign: 'center' },
  loadMore: { width: 160 },
});
