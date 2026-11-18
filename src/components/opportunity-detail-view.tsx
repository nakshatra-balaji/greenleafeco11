// An opportunity's page and the member's current opportunity page (Figma
// community-volunteer-opportunity, -opportunity-blocked, -current, -current-today,
// -current-completed; GLE-181). Presentation only: data comes from the routes
// through use-volunteer.ts.

import { type ReactNode, type RefObject, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { VolunteerCalendarIcon, VolunteerClockIcon, VolunteerRepeatIcon } from '@/components/icons';
import { HomeCard, HomeMutedText, HomeSampleLabel, HomeShell } from '@/components/role-home-ui';
import { CancelSheet, SignUpSheet } from '@/components/volunteer-sheets';
import {
  SkeletonBar,
  VolunteerBackButton,
  VolunteerButton,
  VolunteerErrorCard,
  VolunteerFeatureChip,
  type VolunteerNavProps,
  volunteerNav,
  VolunteerSection,
  VolunteerStatusChip,
} from '@/components/volunteer-ui';
import { HomeLayout, Radii, Sizes, Typography } from '@/constants/theme';
import { VolunteerLayout } from '@/constants/volunteer-layout';
import type { HomeData } from '@/hooks/use-role-home-data';
import type { CurrentOpportunity, OpportunityItem, OpportunityPageData } from '@/hooks/use-volunteer';
import { useTheme } from '@/hooks/use-theme';
import {
  ACCESSIBILITY_FEATURE_LABELS,
  canWithdraw,
  farmLine,
  longDate,
  spokenTimeRange,
  spotsFilledText,
  timeRange,
  type SignUpAvailability,
} from '@/utils/volunteer';

interface DetailViewProps extends VolunteerNavProps {
  name: string;
  onBack: () => void;
  onRetry: () => void;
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

export function OpportunityPageView({ name, state, onBack, onRetry, onSignUp, message, busy = false, ...nav }: OpportunityPageViewProps) {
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
    <HomeShell variant="community" name={name} pageTitle="Opportunity" nav={volunteerNav(nav)} aboveNav={action || undefined}>
      <DetailBody state={state} onBack={onBack} onRetry={onRetry} loadingLabel="Loading opportunity" errorTitle="Couldn’t load this opportunity">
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
    </HomeShell>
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
  const theme = useTheme();
  let button: ReactNode;
  let reason: string | null = null;
  switch (availability.kind) {
    case 'open':
      button = <VolunteerButton ref={triggerRef} label={busy ? 'Signing up…' : 'Sign up'} tone="lime" onPress={busy ? undefined : onPress} />;
      break;
    case 'full':
      button = <VolunteerButton label="Full" tone="lime" accessibilityLabel="Full, no spots left" />;
      break;
    case 'signed_up':
      // TODO(design): no frame for an opportunity's own page once you've signed up for it.
      reason = 'You’re signed up for this opportunity.';
      button = <VolunteerButton label="Signed up" tone="lime" accessibilityLabel={`Signed up, ${reason}`} />;
      break;
  }
  return (
    <View style={[styles.bottomAction, { backgroundColor: theme.canvas }]}>
      {/* TODO(design): no frame for a refused sign-up; ui-spec §8's inline message above the button. */}
      {message && (
        <Text accessibilityRole="alert" style={[Typography.homeSmall, styles.centered, { color: theme.forest }]}>
          {message}
        </Text>
      )}
      {button}
      {reason && (
        <Text style={[Typography.homeSmall, styles.centered, { color: theme.gray2 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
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
}

export function CurrentOpportunityView({ name, state, onBack, onRetry, onCancel, message, busy = false, ...nav }: CurrentOpportunityViewProps) {
  const theme = useTheme();
  const [sheetOpen, setSheetOpen] = useState(false);
  const trigger = useRef<View>(null);
  const ready = state.status === 'ready' ? state.data : null;
  // Only an upcoming signup has the button (Figma community-volunteer-current-completed has none).
  const showCancel = ready && canWithdraw(ready.status);

  const action = showCancel ? (
    <View style={[styles.bottomAction, { backgroundColor: theme.canvas }]}>
      {message && (
        <Text accessibilityRole="alert" style={[Typography.homeSmall, styles.centered, { color: theme.forest }]}>
          {message}
        </Text>
      )}
      <VolunteerButton
        ref={trigger}
        label={busy ? 'Cancelling…' : 'Cancel sign-up'}
        tone="mist"
        onPress={onCancel && !busy ? () => setSheetOpen(true) : undefined}
      />
    </View>
  ) : undefined;

  return (
    <HomeShell variant="community" name={name} pageTitle="Your opportunity" nav={volunteerNav(nav)} aboveNav={action}>
      <DetailBody state={state} onBack={onBack} onRetry={onRetry} loadingLabel="Loading your opportunity" errorTitle="Couldn’t load your opportunity">
        {(data) => (
          <>
            <OpportunityDetails opportunity={data.opportunity} status={<VolunteerStatusChip status={data.status} />} />
            <SignupOutcome current={data} />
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
    </HomeShell>
  );
}

/**
 * What came of a decided signup: the tokens earned, or the farm's reason.
 * TODO(design): no frame shows these; a section in the page's style.
 */
function SignupOutcome({ current }: { current: CurrentOpportunity }) {
  const theme = useTheme();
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
    <VolunteerSection title="Outcome">
      <Text style={[Typography.homeBody, { color: theme.forest }]}>{text}</Text>
    </VolunteerSection>
  );
}

function DetailBody<T>({
  state,
  onBack,
  onRetry,
  loadingLabel,
  errorTitle,
  children,
}: {
  state: HomeData<T>;
  onBack: () => void;
  onRetry: () => void;
  loadingLabel: string;
  errorTitle: string;
  children: (data: T) => ReactNode;
}) {
  let body: ReactNode;
  switch (state.status) {
    case 'loading':
      // TODO(design): no loading frame for this page; bars in the loading frame's style.
      body = (
        <View accessible accessibilityLabel={loadingLabel} accessibilityState={{ busy: true }} style={styles.loading}>
          <SkeletonBar width={VolunteerLayout.skeletonFarm} height={VolunteerLayout.skeletonHeadingHeight} />
          <SkeletonBar width={VolunteerLayout.skeletonDate} height={VolunteerLayout.skeletonDateHeight} />
          <SkeletonBar width={VolunteerLayout.skeletonFarm} height={VolunteerLayout.skeletonCardMinHeight / 2} />
        </View>
      );
      break;
    case 'error':
      // An unknown opportunity uses this card too (no not-found frame).
      body = <VolunteerErrorCard title={errorTitle} onRetry={onRetry} />;
      break;
    case 'unavailable':
      body = (
        <HomeCard variant="community" style={styles.cardPadding}>
          <HomeMutedText>Volunteer opportunities will appear here once they’re connected.</HomeMutedText>
        </HomeCard>
      );
      break;
    case 'ready':
      body = (
        <>
          {state.sample && <HomeSampleLabel />}
          {children(state.data)}
        </>
      );
      break;
  }
  return (
    <>
      <VolunteerBackButton label="Back to volunteer" onPress={onBack} />
      {body}
    </>
  );
}

function OpportunityDetails({
  opportunity,
  status,
  showSpots = false,
  showDescription = false,
}: {
  opportunity: OpportunityItem;
  status?: ReactNode;
  showSpots?: boolean;
  showDescription?: boolean;
}) {
  const theme = useTheme();
  const filled = Math.min(1, opportunity.spotsTotal ? opportunity.spotsFilled / opportunity.spotsTotal : 0);
  return (
    <>
      <View style={styles.identity}>
        <Text accessibilityRole="header" style={[Typography.heading4, { color: theme.forest }]}>
          {opportunity.title}
        </Text>
        <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>{farmLine(opportunity)}</Text>
        {status}
      </View>

      <View style={[styles.summary, { backgroundColor: theme.white }]}>
        <SummaryRow icon={<VolunteerCalendarIcon />} text={longDate(opportunity.date)} />
        <SummaryRow
          icon={<VolunteerClockIcon />}
          text={timeRange(opportunity.startTime, opportunity.endTime)}
          label={spokenTimeRange(opportunity.startTime, opportunity.endTime)}
        />
        {/* TODO(design): the frames always show Repeats; one that doesn't repeat shows "Does not repeat". */}
        <SummaryRow icon={<VolunteerRepeatIcon />} text={opportunity.repeats ?? 'Does not repeat'} />
      </View>

      {showSpots && (
        <View style={styles.spots}>
          <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>{spotsFilledText(opportunity)}</Text>
          {/* The text above is the bar's equivalent, so the bar itself is hidden from screen readers. */}
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[styles.track, { backgroundColor: theme.mist }]}
          >
            <View style={[styles.fill, { width: `${filled * 100}%`, backgroundColor: theme.primary }]} />
          </View>
        </View>
      )}

      {/* TODO(design): the current frames have no description; it's shown on the opportunity page only. */}
      {showDescription && <Text style={[Typography.homeBody, { color: theme.forest }]}>{opportunity.description}</Text>}

      <VolunteerSection title="What you’ll do">
        <View style={styles.list}>
          {opportunity.completionRequirements.map((item) => (
            <Text key={item} style={[Typography.homeBody, { color: theme.forest }]}>
              • {item}
            </Text>
          ))}
        </View>
      </VolunteerSection>

      <VolunteerSection title="Safety">
        <Text style={[Typography.homeBody, { color: theme.forest }]}>{opportunity.safetyInfo}</Text>
      </VolunteerSection>

      <VolunteerSection title="Accessibility">
        {opportunity.accessibilityFeatures.length > 0 && (
          <View style={styles.chips}>
            {opportunity.accessibilityFeatures.map((feature) => (
              <VolunteerFeatureChip key={feature} label={ACCESSIBILITY_FEATURE_LABELS[feature]} />
            ))}
          </View>
        )}
        <Text style={[Typography.homeBody, { color: theme.forest }]}>{opportunity.accessibilityInfo}</Text>
      </VolunteerSection>
    </>
  );
}

function SummaryRow({ icon, text, label }: { icon: ReactNode; text: string; label?: string }) {
  const theme = useTheme();
  return (
    <View style={styles.summaryRow} accessible accessibilityLabel={label ?? text}>
      <View style={styles.icon}>{icon}</View>
      <Text style={[Typography.homeBody, styles.grow, { color: theme.forest }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cardPadding: { padding: HomeLayout.cardPadding },
  loading: { gap: VolunteerLayout.cardGap },
  identity: { gap: VolunteerLayout.cardGap },
  summary: { padding: VolunteerLayout.cardPadding, gap: VolunteerLayout.detailRowGap, borderRadius: Radii.homeCommunity },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: VolunteerLayout.detailRowGap },
  icon: { width: Sizes.homeIcon, height: Sizes.homeIcon, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1, minWidth: 0 },
  spots: { gap: VolunteerLayout.textGap },
  track: { height: VolunteerLayout.progressHeight, borderRadius: Radii.round, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: Radii.round },
  list: { gap: VolunteerLayout.textGap },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: VolunteerLayout.textGap },
  bottomAction: { alignSelf: 'stretch', gap: VolunteerLayout.cardGap, paddingTop: VolunteerLayout.bottomActionPadding / 2 },
  centered: { textAlign: 'center' },
});
