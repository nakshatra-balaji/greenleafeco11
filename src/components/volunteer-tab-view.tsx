// The community Volunteer tab (Figma community-volunteer, -no-current, -empty,
// -loading, -error; GLE-181). Presentation only: data comes from
// src/app/(app)/(community)/volunteer.tsx through use-volunteer.ts.

import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CurrentOpportunityCard } from '@/components/current-opportunity-card';
import { QueueEmptyLeafIcon } from '@/components/icons';
import { OpportunityCard, OpportunityCardLoading } from '@/components/opportunity-card';
import { HomeActionButton, HomeCard, HomeMutedText, HomeSampleLabel, HomeShell, HomeTextLink } from '@/components/role-home-ui';
import { SkeletonBar, VolunteerErrorCard, type VolunteerNavProps, volunteerNav } from '@/components/volunteer-ui';
import { HomeLayout, Radii, Sizes, Typography } from '@/constants/theme';
import { VolunteerLayout } from '@/constants/volunteer-layout';
import type { HomeData } from '@/hooks/use-role-home-data';
import type { VolunteerTabData } from '@/hooks/use-volunteer';
import { useTheme } from '@/hooks/use-theme';

export interface VolunteerTabViewProps extends Omit<VolunteerNavProps, 'onVolunteer'> {
  name: string;
  state: HomeData<VolunteerTabData>;
  onRetry: () => void;
  onOpenOpportunity?: (id: string) => void;
  /** Opens one of the member's signups by its ID. */
  onOpenCurrent?: (signupId: string) => void;
  /** Loads the next page of open opportunities. */
  onLoadMore?: () => void;
  /** The farm the list is narrowed to, from its page's "See all"; undefined for every farm. */
  farmName?: string;
  /** Clears the farm, showing every farm's opportunities. */
  onShowAllFarms?: () => void;
}

export function VolunteerTabView({ name, state, onRetry, onOpenOpportunity, onOpenCurrent, onLoadMore, farmName, onShowAllFarms, ...nav }: VolunteerTabViewProps) {
  const theme = useTheme();
  let body: ReactNode;
  switch (state.status) {
    case 'loading':
      body = (
        <View accessible accessibilityLabel="Loading opportunities" accessibilityState={{ busy: true }} style={styles.list}>
          <SkeletonBar width={VolunteerLayout.skeletonHeading} height={VolunteerLayout.skeletonHeadingHeight} />
          <OpportunityCardLoading />
          <OpportunityCardLoading />
          <OpportunityCardLoading />
          <OpportunityCardLoading />
        </View>
      );
      break;
    case 'error':
      body = <VolunteerErrorCard title="Couldn’t load opportunities" onRetry={onRetry} />;
      break;
    case 'unavailable':
      body = (
        <HomeCard variant="community" style={styles.cardPadding}>
          <HomeMutedText>Volunteer opportunities will appear here once they’re connected.</HomeMutedText>
        </HomeCard>
      );
      break;
    case 'ready': {
      const { mine, opportunities, nextAfter, loadingMore, loadMoreError } = state.data;
      body = (
        <>
          {state.sample && <HomeSampleLabel />}
          {mine.map((current) => (
            <CurrentOpportunityCard key={current.signupId} current={current} onOpen={onOpenCurrent && (() => onOpenCurrent(current.signupId))} />
          ))}
          {farmName && (
            // TODO(design): no frame for one farm's list; a line naming it, with a link back to every farm.
            <View style={styles.filter}>
              <HomeMutedText>{`Showing opportunities at ${farmName}.`}</HomeMutedText>
              {onShowAllFarms && <HomeTextLink label="Show every farm" onPress={onShowAllFarms} />}
            </View>
          )}
          {opportunities.length === 0 ? (
            <EmptyOpportunities />
          ) : (
            <View style={styles.list}>
              <Text accessibilityRole="header" style={[Typography.heading5, { color: theme.forest }]}>
                Open opportunities
              </Text>
              {opportunities.map((opportunity) => (
                <OpportunityCard key={opportunity.id} opportunity={opportunity} onOpen={onOpenOpportunity} />
              ))}
              {/* TODO(design): no frame for paging; a secondary button under the list, as on the admin lists. */}
              {nextAfter && onLoadMore && (
                <HomeActionButton
                  variant="community"
                  tone="secondary"
                  label={loadingMore ? 'Loading…' : 'Show more'}
                  onPress={loadingMore ? undefined : onLoadMore}
                />
              )}
              {loadMoreError && <HomeMutedText>{loadMoreError}</HomeMutedText>}
            </View>
          )}
        </>
      );
      break;
    }
  }

  return (
    <HomeShell variant="community" name={name} pageTitle="Volunteer" nav={volunteerNav(nav)}>
      {body}
    </HomeShell>
  );
}

/** Figma community-volunteer-empty: the Playful empty state with no button. */
function EmptyOpportunities() {
  const theme = useTheme();
  return (
    <HomeCard variant="community" style={[styles.empty, { borderColor: theme.white }]}>
      <View style={[styles.emblem, { backgroundColor: theme.mist }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.emblemIcon}>
          <QueueEmptyLeafIcon />
        </View>
      </View>
      <Text accessibilityRole="header" style={[Typography.homeTitle, styles.centered, { color: theme.forest }]}>
        A little pause in the field
      </Text>
      <Text style={[Typography.homeBody, styles.centered, { color: theme.gray2 }]}>
        {'No open opportunities right now.\nCheck back soon to lend a hand.'}
      </Text>
    </HomeCard>
  );
}

const styles = StyleSheet.create({
  cardPadding: { padding: HomeLayout.cardPadding },
  list: { gap: VolunteerLayout.listGap },
  filter: { gap: VolunteerLayout.textGap },
  empty: { alignItems: 'center', padding: HomeLayout.emptyPadding, gap: HomeLayout.emptyGap },
  emblem: { width: Sizes.queueEmblem, height: Sizes.queueEmblem, borderRadius: Radii.round, alignItems: 'center', justifyContent: 'center' },
  emblemIcon: { width: Sizes.queueEmblemIcon, height: Sizes.queueEmblemIcon },
  centered: { textAlign: 'center' },
});
