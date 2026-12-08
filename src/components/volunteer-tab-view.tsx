// The community Volunteer tab (Figma community-volunteer, -empty, -error).
// Presentation only: data comes from src/app/(app)/(community)/volunteer.tsx
// through use-volunteer.ts.

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  CommunityButton,
  CommunityLoading,
  CommunityMessageCard,
  CommunityMutedText,
  CommunitySection,
  CommunityShell,
  CommunityTextLink,
  DateCard,
  communityNav,
} from '@/components/community-ui';
import { HomeSampleLabel } from '@/components/role-home-ui';
import { CommunityLayout } from '@/constants/community-theme';
import type { HomeData } from '@/hooks/use-role-home-data';
import type { CurrentOpportunity, OpportunityItem, VolunteerTabData } from '@/hooks/use-volunteer';
import {
  FULL_REASON,
  STATUS_LABELS,
  currentCardLabel,
  farmLine,
  isFull,
  opportunityCardLabel,
  spotsFilledText,
  timeRange,
} from '@/utils/volunteer';

export interface VolunteerTabViewProps {
  state: HomeData<VolunteerTabData>;
  onRetry: () => void;
  onHome: () => void;
  onFarms: () => void;
  onWallet?: () => void;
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

/** "Clover Creek Farm · Asheville, NC · 9–11 am" */
function whereAndWhen(opportunity: OpportunityItem): string {
  return `${farmLine(opportunity)} · ${timeRange(opportunity.startTime, opportunity.endTime)}`;
}

export function VolunteerTabView({
  state,
  onRetry,
  onHome,
  onFarms,
  onWallet,
  onOpenOpportunity,
  onOpenCurrent,
  onLoadMore,
  farmName,
  onShowAllFarms,
}: VolunteerTabViewProps) {
  let body: ReactNode;
  switch (state.status) {
    case 'loading':
      body = <CommunityLoading label="Loading opportunities…" />;
      break;
    case 'error':
      body = <CommunityMessageCard alert title="Couldn’t load opportunities" message="Please try again in a moment." action={{ label: 'Retry', onPress: onRetry }} />;
      break;
    case 'unavailable':
      body = <CommunityMessageCard title="Not connected yet" message="Volunteer opportunities will appear here once they’re connected." />;
      break;
    case 'ready': {
      const { mine, opportunities, nextAfter, loadingMore, loadMoreError } = state.data;
      body = (
        <>
          {state.sample && <HomeSampleLabel />}
          {mine.length > 0 && (
            <CommunitySection title="Your opportunities">
              {mine.map((current, index) => (
                <MineCard key={current.signupId} current={current} soonest={index === 0} onOpen={onOpenCurrent} />
              ))}
            </CommunitySection>
          )}
          {farmName && (
            // TODO(design): no frame for one farm's list; a line naming it, with a link back to every farm.
            <View style={styles.filter}>
              <CommunityMutedText>{`Showing opportunities at ${farmName}.`}</CommunityMutedText>
              {onShowAllFarms && <CommunityTextLink label="Show every farm" onPress={onShowAllFarms} />}
            </View>
          )}
          {opportunities.length === 0 ? (
            <CommunityMessageCard title="A little pause in the field" message={'No open opportunities right now.\nCheck back soon to lend a hand.'} />
          ) : (
            <CommunitySection title="Open opportunities">
              {opportunities.map((opportunity) => (
                <OpenCard key={opportunity.id} opportunity={opportunity} onOpen={onOpenOpportunity} />
              ))}
              {/* TODO(design): no frame for paging; a button under the list. */}
              {nextAfter && onLoadMore && (
                <CommunityButton label={loadingMore ? 'Loading…' : 'Show more'} onPress={loadingMore ? undefined : onLoadMore} />
              )}
              {loadMoreError && <CommunityMutedText>{loadMoreError}</CommunityMutedText>}
            </CommunitySection>
          )}
        </>
      );
      break;
    }
  }

  return (
    <CommunityShell title="Volunteer" nav={communityNav('Volunteer', { onHome, onFarms, onWallet })}>
      {body}
    </CommunityShell>
  );
}

/** One of the member's signups: its standing is the last line. The soonest glows unless it's waiting on the farm. */
function MineCard({ current, soonest, onOpen }: { current: CurrentOpportunity; soonest: boolean; onOpen?: (signupId: string) => void }) {
  const { opportunity, status } = current;
  const waiting = status === 'awaiting_confirmation';
  return (
    <DateCard
      date={opportunity.date}
      title={opportunity.title}
      lines={[whereAndWhen(opportunity)]}
      status={STATUS_LABELS[status]}
      muted={waiting}
      highlight={soonest && !waiting}
      onPress={onOpen && (() => onOpen(current.signupId))}
      accessibilityLabel={currentCardLabel(opportunity, status)}
    />
  );
}

/** An open opportunity with its spots filled. A Full one can't be opened. */
function OpenCard({ opportunity, onOpen }: { opportunity: OpportunityItem; onOpen?: (id: string) => void }) {
  const full = isFull(opportunity);
  return (
    <DateCard
      date={opportunity.date}
      title={opportunity.title}
      lines={[whereAndWhen(opportunity)]}
      status={full ? FULL_REASON : spotsFilledText(opportunity)}
      muted={full}
      onPress={!full && onOpen ? () => onOpen(opportunity.id) : undefined}
      accessibilityLabel={opportunityCardLabel(opportunity)}
    />
  );
}

const styles = StyleSheet.create({
  filter: { gap: CommunityLayout.textGap },
});
