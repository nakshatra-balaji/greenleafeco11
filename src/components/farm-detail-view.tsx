// A farm's page for community members (Figma community-farm-detail, -no-
// volunteering, -loading, and -error). Presentation only: data comes from
// src/app/(app)/(community)/farm-detail.tsx through use-farm-detail.ts.

import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FarmBadgeRow } from '@/components/farm-badge-row';
import { FarmVolunteerRow } from '@/components/farm-volunteer-row';
import {
  FarmBackIcon,
  FarmErrorIcon,
  FarmRetryIcon,
  NavFarmsSelectedIcon,
  NavHomeOutlineIcon,
  NavVolunteerIcon,
  NavWalletIcon,
} from '@/components/icons';
import { HomeActionButton, HomeCard, HomeMutedText, HomeSampleLabel, HomeShell } from '@/components/role-home-ui';
import { HomeLayout, MobileLayout, Radii, Sizes, Typography } from '@/constants/theme';
import { usStateName } from '@/constants/us-states';
import type { FarmDetail } from '@/hooks/use-farm-detail';
import type { HomeData } from '@/hooks/use-role-home-data';
import { useTheme } from '@/hooks/use-theme';
import { badgeWord } from '@/utils/farm-discovery';

/** The page lists up to two opportunities; "See all" leads to the rest. */
export const MAX_OPPORTUNITIES = 2;

export interface FarmDetailViewProps {
  name: string;
  state: HomeData<FarmDetail>;
  /** Back, to farm discovery. */
  onBack: () => void;
  onRetry: () => void;
  /** The Home item in the bottom bar. */
  onHome: () => void;
  /** The Volunteer item in the bottom bar. */
  onVolunteer?: () => void;
  /** The Wallet item in the bottom bar. */
  onWallet?: () => void;
  /** Opens Verify a badge. */
  onVerifyBadge?: (badgeId: string) => void;
  /** Opens an opportunity's page. Undefined for the samples, whose rows aren't real opportunities. */
  onOpenOpportunity?: (opportunityId: string) => void;
  /** Opens the Volunteer tab, narrowed to this farm. */
  onSeeAllOpportunities?: () => void;
}

export function FarmDetailView({
  name,
  state,
  onBack,
  onRetry,
  onHome,
  onVolunteer,
  onWallet,
  onVerifyBadge,
  onOpenOpportunity,
  onSeeAllOpportunities,
}: FarmDetailViewProps) {
  // Farms stays selected: this page is part of the Farms destination.
  const nav = [
    { label: 'Home', icon: <NavHomeOutlineIcon />, onPress: onHome },
    { label: 'Farms', icon: <NavFarmsSelectedIcon />, selected: true },
    { label: 'Volunteer', icon: <NavVolunteerIcon />, onPress: onVolunteer },
    { label: 'Wallet', icon: <NavWalletIcon />, onPress: onWallet },
  ];

  let body: ReactNode;
  if (state.status === 'loading') {
    body = <FarmDetailLoading />;
  } else if (state.status === 'error') {
    body = <FarmDetailError onRetry={onRetry} />;
  } else if (state.status === 'unavailable') {
    body = (
      <HomeCard variant="community" style={styles.cardPadding}>
        <HomeMutedText>Farm details will appear here once farm listings are connected.</HomeMutedText>
      </HomeCard>
    );
  } else {
    body = (
      <FarmDetailContent
        farm={state.data}
        sample={state.sample}
        onVerifyBadge={onVerifyBadge}
        onOpenOpportunity={onOpenOpportunity}
        onSeeAllOpportunities={onSeeAllOpportunities}
      />
    );
  }

  return (
    <HomeShell variant="community" name={name} pageTitle="Farm details" nav={nav}>
      <BackButton onPress={onBack} />
      {body}
    </HomeShell>
  );
}

function BackButton({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Back to farms" onPress={onPress} style={[styles.back, { backgroundColor: theme.white }]}>
      <View style={styles.icon}>
        <FarmBackIcon />
      </View>
      <Text style={[Typography.homeSmall, { color: theme.forest }]}>Back</Text>
    </Pressable>
  );
}

function FarmDetailContent({
  farm,
  sample,
  onVerifyBadge,
  onOpenOpportunity,
  onSeeAllOpportunities,
}: { farm: FarmDetail; sample: boolean } & Pick<FarmDetailViewProps, 'onVerifyBadge' | 'onOpenOpportunity' | 'onSeeAllOpportunities'>) {
  const theme = useTheme();
  const count = farm.badges.length;
  // As on the discovery card: an upcoming opportunity with a spot left (decided 2026-11-16).
  const volunteersNeeded = farm.opportunities.some((opportunity) => opportunity.spotsFilled < opportunity.spotsTotal);
  const shown = farm.opportunities.slice(0, MAX_OPPORTUNITIES);

  return (
    <>
      {sample && <HomeSampleLabel />}
      <View style={styles.identity}>
        <Text accessibilityRole="header" style={[Typography.heading4, { color: theme.forest }]}>
          {farm.name}
        </Text>
        <Text accessibilityLabel={`${farm.city}, ${usStateName(farm.state)}`} style={[Typography.homeSmall, { color: theme.gray2 }]}>
          {farm.city}, {farm.state}
        </Text>
      </View>

      <View
        accessible
        accessibilityLabel={`${count} ${badgeWord(count)}${volunteersNeeded ? ', volunteers needed' : ''}`}
        style={[styles.summary, { backgroundColor: theme.white }]}
      >
        {/* Stat pill (ui-spec §3.11): Lime fill, Forest text. */}
        <View style={[styles.stat, { backgroundColor: theme.accent }]}>
          <Text style={[Typography.homeButton, { color: theme.forest }]}>{count}</Text>
          <Text style={[Typography.homeCaption, { color: theme.forest }]}>{badgeWord(count)}</Text>
        </View>
        {volunteersNeeded && (
          <View style={styles.volunteers}>
            <View style={styles.icon}>
              <NavVolunteerIcon />
            </View>
            <Text style={[Typography.homeCaption, { color: theme.forest }]}>Volunteers needed</Text>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={[Typography.heading5, { color: theme.forest }]}>
          Badges earned
        </Text>
        {count === 0 ? (
          // TODO(design): no frame for a farm without badges; §8's Playful empty line.
          <HomeMutedText>No badges earned yet.</HomeMutedText>
        ) : (
          farm.badges.map((badge) => <FarmBadgeRow key={badge.id} badge={badge} onVerify={onVerifyBadge} />)
        )}
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={[Typography.heading5, { color: theme.forest }]}>
          Volunteer opportunities
        </Text>
        {shown.length === 0 ? (
          <View style={[styles.none, { backgroundColor: theme.mist }]}>
            <Text style={[Typography.homeBody, { color: theme.forest }]}>No open opportunities right now.</Text>
          </View>
        ) : (
          <>
            {shown.map((opportunity) => (
              <FarmVolunteerRow key={opportunity.id} opportunity={opportunity} onOpen={onOpenOpportunity} />
            ))}
            {/* The frame's white-on-Leaf label (3.15:1) is Forest here (5.23:1), per the project owner. */}
            <HomeActionButton
              variant="community"
              tone="primaryDarkLabel"
              label="See all volunteer opportunities"
              onPress={onSeeAllOpportunities}
            />
          </>
        )}
      </View>
    </>
  );
}

/** The error card (Figma community-farm-detail-error) and a Lime Retry button. */
function FarmDetailError({ onRetry }: { onRetry: () => void }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <View accessibilityRole="alert" style={[styles.error, { backgroundColor: theme.mist, shadowColor: theme.navShadow }]}>
        <View style={styles.errorIcon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <FarmErrorIcon />
        </View>
        <View style={styles.errorText}>
          <Text style={[Typography.homeSmall, { color: theme.forest }]}>Couldn’t load this farm</Text>
          <Text style={[Typography.homeCaption, { color: theme.gray2 }]}>Please try again in a moment.</Text>
        </View>
        <View style={styles.icon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <FarmRetryIcon />
        </View>
      </View>
      <HomeActionButton variant="community" tone="secondary" label="Retry" onPress={onRetry} />
    </View>
  );
}

/** Loading skeleton (Figma community-farm-detail-loading). */
function FarmDetailLoading() {
  const theme = useTheme();
  const bar = (width: number | `${number}%`, height: number) => <View style={[styles.bar, { width, height, backgroundColor: theme.mist }]} />;
  const card = (children: ReactNode, key: number) => (
    <View key={key} style={[styles.skeletonCard, { backgroundColor: theme.white }]}>
      {children}
    </View>
  );
  return (
    <View accessible accessibilityLabel="Loading farm" accessibilityState={{ busy: true }} style={styles.section}>
      <View style={styles.identity}>
        {bar('80%', Sizes.skeletonNameHeight)}
        {bar(Sizes.skeletonLocation, Sizes.skeletonLocationHeight)}
      </View>
      {card(
        <View style={styles.skeletonRow}>
          {bar(Sizes.skeletonStat, Sizes.skeletonStatHeight)}
          {bar('50%', Sizes.skeletonLocationHeight)}
        </View>,
        0,
      )}
      {bar(Sizes.skeletonMedals, Sizes.skeletonNameHeight)}
      {[1, 2, 3].map((key) =>
        card(
          <View style={styles.skeletonRow}>
            <View style={[styles.skeletonMedal, { backgroundColor: theme.mist }]} />
            <View style={styles.skeletonFacts}>
              {bar('80%', Sizes.skeletonLocationHeight)}
              {bar('55%', Sizes.skeletonLocationHeight)}
              {bar('70%', Sizes.skeletonLocationHeight)}
            </View>
          </View>,
          key,
        ),
      )}
      {bar('75%', Sizes.skeletonNameHeight)}
      {[4, 5].map((key) => card(<>{bar('70%', Sizes.skeletonLocationHeight)}{bar('45%', Sizes.skeletonLocationHeight)}{bar('40%', Sizes.skeletonLocationHeight)}</>, key))}
    </View>
  );
}

const styles = StyleSheet.create({
  cardPadding: { padding: HomeLayout.cardPadding },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: HomeLayout.itemGap,
    minHeight: MobileLayout.minTouchTarget,
    paddingHorizontal: HomeLayout.discoveryCardPadding,
    borderRadius: Radii.round,
  },
  icon: { width: Sizes.homeIcon, height: Sizes.homeIcon },
  identity: { gap: HomeLayout.itemGap },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HomeLayout.discoveryGap,
    padding: HomeLayout.discoveryCardPadding,
    borderRadius: Radii.homeCommunity,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HomeLayout.entryGap,
    minHeight: Sizes.statPillHeight,
    paddingHorizontal: HomeLayout.emptyPadding,
    borderRadius: Radii.round,
  },
  volunteers: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.textGap },
  section: { gap: HomeLayout.discoveryGap },
  none: { padding: HomeLayout.emptyPadding, borderRadius: Radii.homeCommunity },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HomeLayout.discoveryGap,
    padding: HomeLayout.discoveryCardPadding,
    borderRadius: Radii.homeCommunity,
    shadowOffset: { width: 0, height: HomeLayout.navShadowOffsetY },
    shadowOpacity: 1,
    shadowRadius: HomeLayout.navShadowRadius,
    elevation: 4,
  },
  // The frame turns the 24px error icon 60° inside a 26px box.
  errorIcon: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '60deg' }] },
  errorText: { flex: 1, minWidth: 0, gap: HomeLayout.textGap },
  bar: { borderRadius: Radii.round },
  skeletonCard: { gap: HomeLayout.itemGap, padding: HomeLayout.discoveryCardPadding, borderRadius: Radii.homeCommunity },
  skeletonRow: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.discoveryGap },
  skeletonMedal: { width: Sizes.medalWidth, height: Sizes.medalWidth, borderRadius: Radii.round },
  skeletonFacts: { flex: 1, gap: HomeLayout.itemGap },
});
