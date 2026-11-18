// The community Volunteer tab (Figma community-volunteer, -no-current, -empty,
// -loading, -error; GLE-181). Presentation only: data comes from
// src/app/(app)/(community)/volunteer.tsx through use-volunteer.ts.

import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CurrentOpportunityCard } from '@/components/current-opportunity-card';
import { QueueEmptyLeafIcon } from '@/components/icons';
import { OpportunityCard, OpportunityCardLoading } from '@/components/opportunity-card';
import { HomeCard, HomeMutedText, HomeSampleLabel, HomeShell } from '@/components/role-home-ui';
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
  onOpenCurrent?: () => void;
}

export function VolunteerTabView({ name, state, onRetry, onOpenOpportunity, onOpenCurrent, ...nav }: VolunteerTabViewProps) {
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
      const { current, opportunities } = state.data;
      body = (
        <>
          {state.sample && <HomeSampleLabel />}
          {current && <CurrentOpportunityCard current={current} onOpen={onOpenCurrent} />}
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
  empty: { alignItems: 'center', padding: HomeLayout.emptyPadding, gap: HomeLayout.emptyGap },
  emblem: { width: Sizes.queueEmblem, height: Sizes.queueEmblem, borderRadius: Radii.round, alignItems: 'center', justifyContent: 'center' },
  emblemIcon: { width: Sizes.queueEmblemIcon, height: Sizes.queueEmblemIcon },
  centered: { textAlign: 'center' },
});
