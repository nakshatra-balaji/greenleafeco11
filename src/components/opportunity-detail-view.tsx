// An opportunity's page (Figma community-volunteer-opportunity) and the page
// for one of the member's signups, in the same layout. Presentation only: data
// comes from the routes through use-volunteer.ts.

import { type ReactNode, type RefObject, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  CommunityButton,
  CommunityCard,
  CommunityChip,
  CommunityLoading,
  CommunityMessageCard,
  CommunitySection,
  CommunityShell,
  communityNav,
} from '@/components/community-ui';
import { VolunteerApprovalIcon, VolunteerCalendarIcon, VolunteerCheckIcon, VolunteerClockIcon, VolunteerRepeatIcon } from '@/components/icons';
import { FarmVisitCard } from '@/components/farm-visit-card';
import { HomeSampleLabel } from '@/components/role-home-ui';
import { CancelSheet, SignUpSheet } from '@/components/volunteer-sheets';
import { CommunityColors, CommunityLayout, CommunityType } from '@/constants/community-theme';
import type { HomeData } from '@/hooks/use-role-home-data';
import type { CurrentOpportunity, CurrentStatus, OpportunityItem, OpportunityPageData } from '@/hooks/use-volunteer';
import {
  ACCESSIBILITY_FEATURE_LABELS,
  STATUS_LABELS,
  canWithdraw,
  farmLine,
  longDate,
  spokenTimeRange,
  spotsFilledText,
  timeRange,
  type SignUpAvailability,
} from '@/utils/volunteer';

interface DetailViewProps {
  onBack: () => void;
  onRetry: () => void;
  onHome: () => void;
  onFarms: () => void;
  onVolunteer?: () => void;
  onWallet?: () => void;
}

export interface OpportunityPageViewProps extends DetailViewProps {
  state: HomeData<OpportunityPageData>;
  /** Confirms the sign-up. Undefined when it isn't possible, or while one is being sent. */
  onSignUp?: () => void;
  /** Why the last sign-up didn't go through, such as terms the farm has changed since. */
  message?: string | null;
  /** A sign-up is being sent. */
  busy?: boolean;
}

export function OpportunityPageView({ state, onBack, onRetry, onSignUp, message, busy = false, onHome, onFarms, onVolunteer, onWallet }: OpportunityPageViewProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const trigger = useRef<View>(null);
  const ready = state.status === 'ready' ? state.data : null;

  const action = ready && (
    <SignUpAction
      availability={ready.availability}
      busy={busy}
      message={message ?? null}
      onPress={onSignUp ? () => setSheetOpen(true) : undefined}
      triggerRef={trigger}
    />
  );

  return (
    <CommunityShell
      detail
      onBack={onBack}
      backAccessibilityLabel="Back to volunteer"
      title={ready?.opportunity.title}
      subtitle={ready ? farmLine(ready.opportunity) : undefined}
      nav={communityNav('Volunteer', { onHome, onFarms, onVolunteer, onWallet })}
      aboveNav={action || undefined}
    >
      <DetailBody state={state} onRetry={onRetry} loadingLabel="Loading opportunity…" errorTitle="Couldn’t load this opportunity">
        {(data) => <OpportunityDetails opportunity={data.opportunity} showSpots showDescription />}
      </DetailBody>
      {ready && onSignUp && (
        <SignUpSheet
          visible={sheetOpen}
          opportunity={ready.opportunity}
          trigger={trigger}
          onClose={() => setSheetOpen(false)}
          onAction={() => {
            setSheetOpen(false);
            onSignUp();
          }}
        />
      )}
    </CommunityShell>
  );
}

/** Sign up, Full, or already signed up, with why the last sign-up didn't go through above it. */
function SignUpAction({
  availability,
  busy,
  message,
  onPress,
  triggerRef,
}: {
  availability: SignUpAvailability;
  busy: boolean;
  message: string | null;
  onPress?: () => void;
  triggerRef: RefObject<View | null>;
}) {
  let button: ReactNode;
  let reason: string | null = null;
  switch (availability.kind) {
    case 'open':
      button = <CommunityButton ref={triggerRef} label={busy ? 'Signing up…' : 'Sign up'} onPress={busy ? undefined : onPress} />;
      break;
    case 'full':
      button = <CommunityButton label="Full" accessibilityLabel="Full, no spots left" />;
      break;
    case 'signed_up':
      // TODO(design): no frame for an opportunity's own page once you've signed up for it.
      reason = 'You’re signed up for this opportunity.';
      button = <CommunityButton label="Signed up" accessibilityLabel={`Signed up, ${reason}`} />;
      break;
  }
  return (
    <View style={styles.bottomAction}>
      {/* TODO(design): no frame for a refused sign-up; ui-spec §8's inline message above the button. */}
      {message && (
        <Text accessibilityRole="alert" style={[CommunityType.body, styles.centered, styles.forest]}>
          {message}
        </Text>
      )}
      {button}
      {reason && (
        <Text style={[CommunityType.caption, styles.centered, styles.muted]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {reason}
        </Text>
      )}
    </View>
  );
}

export interface CurrentOpportunityViewProps extends DetailViewProps {
  state: HomeData<CurrentOpportunity>;
  /** Confirms the cancel. Undefined once it has started or the farm has decided, or while one is being sent. */
  onCancel?: () => void;
  /** Why the last cancel didn't go through. */
  message?: string | null;
  /** A cancel is being sent. */
  busy?: boolean;
  /** Opens the farm's directions, phone, or email link; rejects when the device can't. */
  onOpenLink?: (url: string) => Promise<unknown>;
}

export function CurrentOpportunityView({ state, onBack, onRetry, onCancel, message, busy = false, onHome, onFarms, onVolunteer, onWallet, onOpenLink }: CurrentOpportunityViewProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const trigger = useRef<View>(null);
  const ready = state.status === 'ready' ? state.data : null;
  // Only an upcoming signup can be cancelled.
  const showCancel = ready && canWithdraw(ready.status);

  const action = showCancel ? (
    <View style={styles.bottomAction}>
      {message && (
        <Text accessibilityRole="alert" style={[CommunityType.body, styles.centered, styles.forest]}>
          {message}
        </Text>
      )}
      <CommunityButton
        ref={trigger}
        tone="outline"
        label={busy ? 'Cancelling…' : 'Cancel sign-up'}
        onPress={onCancel && !busy ? () => setSheetOpen(true) : undefined}
      />
    </View>
  ) : undefined;

  return (
    <CommunityShell
      detail
      onBack={onBack}
      backAccessibilityLabel="Back to volunteer"
      title={ready?.opportunity.title}
      subtitle={ready ? farmLine(ready.opportunity) : undefined}
      belowTitle={ready && <StatusChip status={ready.status} />}
      nav={communityNav('Volunteer', { onHome, onFarms, onVolunteer, onWallet })}
      aboveNav={action}
    >
      <DetailBody state={state} onRetry={onRetry} loadingLabel="Loading your opportunity…" errorTitle="Couldn’t load your opportunity">
        {(data) => (
          <>
            <SignupOutcome current={data} />
            {data.visit && <FarmVisitCard title="Where to go" visit={data.visit} onOpenLink={onOpenLink} />}
            <OpportunityDetails opportunity={data.opportunity} />
          </>
        )}
      </DetailBody>
      {ready && onCancel && (
        <CancelSheet
          visible={sheetOpen}
          opportunity={ready.opportunity}
          trigger={trigger}
          onClose={() => setSheetOpen(false)}
          onAction={() => {
            setSheetOpen(false);
            onCancel();
          }}
        />
      )}
    </CommunityShell>
  );
}

/**
 * A signup's standing, in words with an icon, never color alone. TODO(design):
 * the frames have no page for a signup; this is the Accessibility chip's style.
 */
function StatusChip({ status }: { status: CurrentStatus }) {
  const icon = status === 'completed' ? <VolunteerApprovalIcon /> : status === 'signed_up' || status === 'today' ? <VolunteerCheckIcon /> : undefined;
  return <CommunityChip label={STATUS_LABELS[status]} icon={icon} accessibilityLabel={`Status: ${STATUS_LABELS[status]}`} />;
}

/**
 * What came of a decided signup: the tokens earned, or the farm's reason.
 * TODO(design): no frame shows these; a section in the page's style.
 */
function SignupOutcome({ current }: { current: CurrentOpportunity }) {
  let text: string | null = null;
  if (current.status === 'completed' && current.tokensEarned !== null) {
    text = `You earned ${current.tokensEarned} ${current.tokensEarned === 1 ? 'token' : 'tokens'} from ${current.opportunity.farm.name}.`;
  } else if (current.status === 'awaiting_confirmation') {
    text = 'The farm will confirm whether you completed it.';
  } else if (current.status === 'not_completed') {
    text = current.reason ? `The farm marked this not completed: ${current.reason}` : 'The farm marked this not completed.';
  } else if (current.status === 'cancelled_by_farm') {
    text = current.reason ? `The farm cancelled this opportunity: ${current.reason}` : 'The farm cancelled this opportunity.';
  }
  if (!text) return null;
  return (
    <CommunitySection small title="Outcome">
      <Text style={[CommunityType.body, styles.forest]}>{text}</Text>
    </CommunitySection>
  );
}

function DetailBody<T>({
  state,
  onRetry,
  loadingLabel,
  errorTitle,
  children,
}: {
  state: HomeData<T>;
  onRetry: () => void;
  loadingLabel: string;
  errorTitle: string;
  children: (data: T) => ReactNode;
}) {
  switch (state.status) {
    case 'loading':
      return <CommunityLoading label={loadingLabel} />;
    case 'error':
      // An unknown opportunity uses this card too (no not-found frame).
      return <CommunityMessageCard alert title={errorTitle} message="Please try again in a moment." action={{ label: 'Retry', onPress: onRetry }} />;
    case 'unavailable':
      return <CommunityMessageCard title="Not connected yet" message="Volunteer opportunities will appear here once they’re connected." />;
    case 'ready':
      return (
        <>
          {state.sample && <HomeSampleLabel />}
          {children(state.data)}
        </>
      );
  }
}

function OpportunityDetails({
  opportunity,
  showSpots = false,
  showDescription = false,
}: {
  opportunity: OpportunityItem;
  showSpots?: boolean;
  showDescription?: boolean;
}) {
  const filled = Math.min(1, opportunity.spotsTotal ? opportunity.spotsFilled / opportunity.spotsTotal : 0);
  return (
    <>
      <CommunityCard style={styles.summary}>
        <SummaryRow icon={<VolunteerCalendarIcon />} text={longDate(opportunity.date)} />
        <SummaryRow
          icon={<VolunteerClockIcon />}
          text={timeRange(opportunity.startTime, opportunity.endTime)}
          label={spokenTimeRange(opportunity.startTime, opportunity.endTime)}
        />
        {/* Only the samples repeat; real opportunities don't (recurring ones are out of scope). */}
        {opportunity.repeats && <SummaryRow icon={<VolunteerRepeatIcon />} text={opportunity.repeats} />}
      </CommunityCard>

      {showSpots && (
        <View style={styles.spots}>
          <Text style={[CommunityType.caption, styles.muted]}>{spotsFilledText(opportunity)}</Text>
          {/* The text above is the bar's equivalent, so the bar itself is hidden from screen readers. */}
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.track}>
            <View style={[styles.fill, { width: `${filled * 100}%` }]} />
          </View>
        </View>
      )}

      {/* TODO(design): the frame has no description; the opportunity page shows it under the spots. */}
      {showDescription && !!opportunity.description && <Text style={[CommunityType.body, styles.forest]}>{opportunity.description}</Text>}

      <CommunitySection small title="What you’ll do">
        <View style={styles.list}>
          {opportunity.completionRequirements.map((item) => (
            <Text key={item} style={[CommunityType.body, styles.forest]}>
              • {item}
            </Text>
          ))}
        </View>
      </CommunitySection>

      <CommunitySection small title="Safety">
        <Text style={[CommunityType.body, styles.forest]}>{opportunity.safetyInfo}</Text>
      </CommunitySection>

      <CommunitySection small title="Accessibility">
        {opportunity.accessibilityFeatures.length > 0 && (
          <View style={styles.chips}>
            {opportunity.accessibilityFeatures.map((feature) => (
              <CommunityChip key={feature} label={ACCESSIBILITY_FEATURE_LABELS[feature]} icon={<VolunteerApprovalIcon />} />
            ))}
          </View>
        )}
        <Text style={[CommunityType.body, styles.forest]}>{opportunity.accessibilityInfo}</Text>
      </CommunitySection>
    </>
  );
}

function SummaryRow({ icon, text, label }: { icon: ReactNode; text: string; label?: string }) {
  return (
    <View style={styles.summaryRow} accessible accessibilityLabel={label ?? text}>
      <View style={styles.icon}>{icon}</View>
      <Text style={[CommunityType.body, styles.grow, styles.forest]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  forest: { color: CommunityColors.forest },
  muted: { color: CommunityColors.darkGray },
  summary: { gap: CommunityLayout.sectionGap },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: CommunityLayout.sectionGap },
  icon: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1, minWidth: 0 },
  spots: { gap: CommunityLayout.listGap },
  track: {
    height: 11,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: CommunityColors.mist,
    backgroundColor: CommunityColors.white,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 999, backgroundColor: CommunityColors.leaf },
  list: { gap: CommunityLayout.listGap },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: CommunityLayout.listGap },
  bottomAction: { alignSelf: 'stretch', gap: CommunityLayout.cardGap, paddingTop: CommunityLayout.listGap, backgroundColor: CommunityColors.canvas },
  centered: { textAlign: 'center' },
});
