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
  BLOCKED_REASON,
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
  /** Confirms the sign-up. Undefined when it isn't possible, and in production builds. */
  onSignUp?: () => void;
}

export function OpportunityPageView({ name, state, onBack, onRetry, onSignUp, ...nav }: OpportunityPageViewProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const trigger = useRef<View>(null);
  const ready = state.status === 'ready' ? state.data : null;

  const action = ready && (
    <SignUpAction availability={ready.availability} onPress={onSignUp ? () => setSheetOpen(true) : undefined} triggerRef={trigger} />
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

/** Sign up, Full, Blocked (with its reason under the button), or already signed up. */
function SignUpAction({
  availability,
  onPress,
  triggerRef,
}: {
  availability: SignUpAvailability;
  onPress?: () => void;
  triggerRef: RefObject<View | null>;
}) {
  const theme = useTheme();
  let button: ReactNode;
  let reason: string | null = null;
  switch (availability.kind) {
    case 'open':
      button = <VolunteerButton ref={triggerRef} label="Sign up" tone="lime" onPress={onPress} />;
      break;
    case 'full':
      button = <VolunteerButton label="Full" tone="lime" accessibilityLabel="Full, no spots left" />;
      break;
    case 'blocked':
      reason = BLOCKED_REASON;
      button = <VolunteerButton label="Sign up" tone="lime" accessibilityLabel={`Sign up, ${BLOCKED_REASON}`} />;
      break;
    case 'signed_up':
      // TODO(design): no frame for an opportunity's own page once you've signed up for it.
      reason = 'You’re signed up for this opportunity.';
      button = <VolunteerButton label="Signed up" tone="lime" accessibilityLabel={`Signed up, ${reason}`} />;
      break;
  }
  return (
    <View style={[styles.bottomAction, { backgroundColor: theme.canvas }]}>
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
  /** Confirms the cancel. Undefined once it's Completed, and in production builds. */
  onCancel?: () => void;
}

export function CurrentOpportunityView({ name, state, onBack, onRetry, onCancel, ...nav }: CurrentOpportunityViewProps) {
  const theme = useTheme();
  const [sheetOpen, setSheetOpen] = useState(false);
  const trigger = useRef<View>(null);
  const ready = state.status === 'ready' ? state.data : null;
  // Completed has no button (Figma community-volunteer-current-completed).
  const showCancel = ready && ready.status !== 'completed';

  const action = showCancel ? (
    <View style={[styles.bottomAction, { backgroundColor: theme.canvas }]}>
      <VolunteerButton ref={trigger} label="Cancel sign-up" tone="mist" onPress={onCancel ? () => setSheetOpen(true) : undefined} />
    </View>
  ) : undefined;

  return (
    <HomeShell variant="community" name={name} pageTitle="Your opportunity" nav={volunteerNav(nav)} aboveNav={action}>
      <DetailBody state={state} onBack={onBack} onRetry={onRetry} loadingLabel="Loading your opportunity" errorTitle="Couldn’t load your opportunity">
        {(data) => (
          // TODO(design): a token line for Completed is left out; amounts aren't shown yet.
          <OpportunityDetails opportunity={data.opportunity} status={<VolunteerStatusChip status={data.status} />} />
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
