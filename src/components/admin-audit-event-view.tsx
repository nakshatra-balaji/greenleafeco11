// Log Detail (Figma log-detail; audit log plan step 3). Presentation only;
// data comes from audit-event.tsx through use-audit-log.ts. The frame's
// Related Evidence becomes Changes, every row the event changed with private
// values hidden; its links, Export PDF, and Flag Entry wait for later
// (decided 2026-11-17).

import { Fragment, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AuditTypeDot } from '@/components/admin-audit-log-view';
import { ErrorBanner } from '@/components/error-banner';
import { NavAuditIcon, NavCriteriaBadgeIcon, NavHomeIcon, NavMoreIcon, NavUsersIcon } from '@/components/icons';
import { HomeActionButton, HomeCard, HomeMutedText, HomeShell, HomeTextLink } from '@/components/role-home-ui';
import { HomeLayout, Radii, Sizes, Typography } from '@/constants/theme';
import type { AuditEventState } from '@/hooks/use-audit-log';
import { useTheme } from '@/hooks/use-theme';
import { AUDIT_EVENT_TYPE_LABELS, type AuditEvent } from '@/services/audit-service';
import {
  auditActorName,
  auditFieldValue,
  auditPersonName,
  auditRowHeading,
  auditStatusChange,
  auditSubjectLabel,
  formatAuditTimestamp,
  formatAuditValue,
} from '@/utils/audit-format';

const ROLE_NAMES = { admin: 'Administrator', reviewer: 'Reviewer', farm: 'Farm', community_member: 'Community member' } as const;

export interface AdminAuditEventViewProps {
  state: AuditEventState;
  onBack: () => void;
  onRetry: () => void;
  onHome: () => void;
  onCriteria: () => void;
  onUsers?: () => void;
}

export function AdminAuditEventView({ state, onBack, onRetry, onHome, onCriteria, onUsers }: AdminAuditEventViewProps) {
  const theme = useTheme();
  const nav = [
    { label: 'Home', icon: <NavHomeIcon />, onPress: onHome },
    { label: 'Users', icon: <NavUsersIcon />, onPress: onUsers },
    { label: 'Criteria', icon: <NavCriteriaBadgeIcon />, onPress: onCriteria },
    { label: 'Audit log', icon: <NavAuditIcon />, selected: true, onPress: onBack },
    { label: 'More', icon: <NavMoreIcon /> },
  ];

  return (
    <HomeShell variant="staff" name="" pageTitle="Log detail" nav={nav} fixedHeader>
      <HomeTextLink label="‹ Back to audit log" onPress={onBack} />
      {state.status === 'loading' ? (
        <HomeCard variant="staff" style={styles.card}>
          <HomeMutedText>Loading event…</HomeMutedText>
          <View
            accessible
            accessibilityLabel="Loading event"
            accessibilityState={{ busy: true }}
            style={[styles.skeleton, { backgroundColor: theme.mist }]}
          />
        </HomeCard>
      ) : state.status === 'error' ? (
        <View style={styles.stack}>
          <ErrorBanner message={state.message} />
          <HomeActionButton variant="staff" tone="secondary" label="Try again" onPress={onRetry} />
        </View>
      ) : (
        <EventDetail event={state.event} />
      )}
    </HomeShell>
  );
}

function EventDetail({ event }: { event: AuditEvent }) {
  const theme = useTheme();
  const actor = event.performedBy;
  const performedBy =
    actor.kind === 'user' && actor.role ? `${actor.name} (${ROLE_NAMES[actor.role]})` : auditActorName(actor);
  const status = auditStatusChange(event);
  const subjectName = event.subject.kind === 'profile' ? auditPersonName(event.subject.name) : event.subject.name;

  return (
    <HomeCard variant="staff" style={styles.card}>
      <View style={styles.stack}>
        <Label>Event type</Label>
        <View style={[styles.typePill, { backgroundColor: theme.mist }]}>
          <AuditTypeDot type={event.type} />
          <Text style={[Typography.homeSmall, { color: theme.forest }]}>{AUDIT_EVENT_TYPE_LABELS[event.type]}</Text>
        </View>
      </View>

      <Divider />

      <View style={styles.fields}>
        <Field label="Timestamp" value={formatAuditTimestamp(event.occurredAt)} />
        <Field label="Action" value={event.title} bold />
        <Field label="Performed by" value={performedBy} />
      </View>

      <Divider />

      <Section title="Affected entity">
        {subjectName && <Row label={auditSubjectLabel(event.subject.kind)} value={subjectName} />}
        {event.farm?.name && event.subject.kind !== 'farm' && <Row label="Farm" value={event.farm.name} />}
        {event.member && <Row label="Volunteer" value={auditPersonName(event.member.name)} />}
        {status && (
          <View style={styles.row}>
            <Text style={[Typography.homeSmall, { color: theme.gray3 }]}>Status change</Text>
            <View style={styles.status}>
              <View style={[styles.statusPill, { backgroundColor: theme.gray5 }]}>
                <Text style={[Typography.homeSmallBold, { color: theme.gray2 }]}>{formatAuditValue(status.before)}</Text>
              </View>
              <Text accessibilityLabel="to" style={[Typography.homeSmall, { color: theme.gray3 }]}>→</Text>
              <View style={[styles.statusPill, { backgroundColor: theme.primary }]}>
                <Text style={[Typography.homeSmallBold, { color: theme.white }]}>{formatAuditValue(status.after)}</Text>
              </View>
            </View>
          </View>
        )}
      </Section>

      <Divider />

      <Section title="Changes">
        {event.changes.map((change, index) => (
          <Fragment key={`${change.table}-${index}`}>
            <Text style={[Typography.homeSmallBold, { color: theme.gray2 }]}>{auditRowHeading(change)}</Text>
            {change.fields.map((field) => (
              <Row
                key={field.field}
                label={field.label}
                value={auditFieldValue(field, change.action)}
                muted={field.private}
              />
            ))}
          </Fragment>
        ))}
      </Section>

      {event.notes && (
        <>
          <Divider />
          <View style={styles.stack}>
            <Label>Notes</Label>
            <View style={[styles.notes, { backgroundColor: theme.gray5 }]}>
              <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>{event.notes}</Text>
            </View>
          </View>
        </>
      )}
    </HomeCard>
  );
}

function Label({ children }: { children: string }) {
  const theme = useTheme();
  return <Text style={[Typography.homeSmallBold, { color: theme.gray3 }]}>{children}</Text>;
}

function Field({ label, value, bold = false }: { label: string; value: string; bold?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <Label>{label}</Label>
      <Text style={[bold ? Typography.homeSmallBold : Typography.homeSmall, { color: theme.gray1 }]}>{value}</Text>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[Typography.homeSmallBold, { color: theme.gray1 }]}>{title}</Text>
      <View style={styles.rows}>{children}</View>
    </View>
  );
}

function Row({ label, value, muted = false }: { label: string; value: string; muted?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <Text style={[Typography.homeSmall, styles.rowLabel, { color: theme.gray3 }]}>{label}</Text>
      <Text style={[muted ? Typography.homeSmall : Typography.homeSmallBold, styles.rowValue, { color: muted ? theme.gray3 : theme.gray1 }]}>
        {value}
      </Text>
    </View>
  );
}

function Divider() {
  const theme = useTheme();
  return <View style={[styles.divider, { backgroundColor: theme.borderSubtle }]} />;
}

const styles = StyleSheet.create({
  card: { padding: 18, gap: 20, borderRadius: 12 },
  skeleton: { height: 160, borderRadius: 8 },
  stack: { gap: HomeLayout.itemGap },
  typePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.round,
  },
  fields: { gap: 14 },
  field: { gap: 4 },
  section: { gap: 12 },
  rows: { gap: HomeLayout.rowGap },
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  rowLabel: { flexShrink: 0, maxWidth: '45%' },
  rowValue: { flex: 1, textAlign: 'right' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, flexWrap: 'wrap', justifyContent: 'flex-end' },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  notes: { padding: 12, borderRadius: 6 },
  divider: { height: Sizes.hairline },
});
