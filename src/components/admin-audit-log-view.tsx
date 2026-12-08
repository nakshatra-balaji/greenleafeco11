// The administrator's Audit log tab (Figma audit-log; audit log plan step 3).
// Presentation only; data comes from audit.tsx through use-audit-log.ts.
// Follows the app's admin tabs rather than the frame's older top tab bar.

import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { adminHomeNav } from '@/components/admin-home-nav';
import { ErrorBanner } from '@/components/error-banner';
import {
  FarmSearchIcon,
  FilterChevronDownIcon,
} from '@/components/icons';
import { ReviewQueueSheet } from '@/components/review-queue-sheet';
import { HomeActionButton, HomeCard, HomeMutedText, HomeShell } from '@/components/role-home-ui';
import {
  AUDIT_DATE_RANGES,
  AUDIT_EVENT_DOTS,
  auditDateRangeLabel,
  type AuditDateRange,
} from '@/constants/audit-events';
import { HomeLayout, Sizes, Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
import type { AuditLogFilters, AuditLogState } from '@/hooks/use-audit-log';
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
  onMore?: () => void;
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
  onMore,
}: AdminAuditLogViewProps) {
  const [sheet, setSheet] = useState<'type' | 'range' | null>(null);
  const nav = adminHomeNav({ selected: 'Audit log', onHome, onUsers, onCriteria, onMore });
  const typeLabel = filters.type === 'all' ? 'All types' : AUDIT_EVENT_TYPE_LABELS[filters.type];
  const rangeLabel = auditDateRangeLabel(filters.range);
  const filtered = filters.type !== 'all' || filters.query.trim() !== '';

  return (
    <HomeShell variant="staff" name="" pageTitle="Audit log" nav={nav} fixedHeader>
      <View style={[styles.search, { backgroundColor: Wundergrow.white, borderColor: Wundergrow.mist }]}>
        <View style={styles.searchIcon}>
          <FarmSearchIcon />
        </View>
        <TextInput
          accessibilityLabel="Search the audit log"
          accessibilityHint="Finds events by the person who acted, what it's about, its farm, or its volunteer"
          value={filters.query}
          onChangeText={onQueryChange}
          placeholder="Search by name..."
          placeholderTextColor={Wundergrow.darkGray}
          maxLength={AUDIT_SEARCH_MAX_LENGTH}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          style={[WundergrowType.small, styles.searchInput, { color: Wundergrow.forest }]}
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

  if (state.status === 'loading') {
    return (
      <View style={styles.list}>
        <HomeMutedText variant="staff">Loading events…</HomeMutedText>
        {[0, 1, 2].map((key) => (
          <HomeCard key={key} variant="staff" style={styles.card}>
            <View
              accessible
              accessibilityLabel="Loading event"
              accessibilityState={{ busy: true }}
              style={[styles.skeleton, { backgroundColor: Wundergrow.lightMist }]}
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
        <Text style={[WundergrowType.smallStrong, { color: Wundergrow.forest }]}>No events</Text>
        <HomeMutedText variant="staff">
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
        <Text accessibilityLiveRegion="polite" style={[WundergrowType.caption, styles.center, { color: Wundergrow.darkGray }]}>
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
      style={[styles.card, styles.eventCard, { backgroundColor: Wundergrow.white, borderColor: Wundergrow.mist }]}
    >
      <View style={styles.cardHeader}>
        <View style={styles.type}>
          <AuditTypeDot type={event.type} />
          <Text numberOfLines={1} style={[WundergrowType.smallStrong, styles.shrink, { color: Wundergrow.darkGray }]}>{typeLabel}</Text>
        </View>
        <Text style={[WundergrowType.caption, { color: Wundergrow.darkGray }]}>{time}</Text>
      </View>
      <Text style={[WundergrowType.small, { color: Wundergrow.forest }]}>
        <Text style={WundergrowType.smallStrong}>{actor}</Text>
        {` · ${event.title}`}
      </Text>
      {context !== '' && (
        <Text numberOfLines={1} style={[WundergrowType.small, { color: Wundergrow.darkGray }]}>{context}</Text>
      )}
    </Pressable>
  );
}

function FilterPill({ label, accessibilityLabel, onPress }: { label: string; accessibilityLabel: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      // The pill is 36px tall; the hit area reaches the 44px minimum (ui-spec §5).
      hitSlop={HomeLayout.textGap}
      style={[styles.pill, { backgroundColor: Wundergrow.white, borderColor: Wundergrow.mist }]}
    >
      <Text style={[WundergrowType.small, { color: Wundergrow.forest }]}>{label}</Text>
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
