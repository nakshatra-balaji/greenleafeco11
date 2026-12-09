// A farm's page for community members (Figma community-farm-detail, -no-
// volunteering, and -error, December community design), and its products,
// which have no frame. Presentation only:
// data comes from src/app/(app)/(community)/farm-detail.tsx through
// use-farm-detail.ts.

import { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BadgeSeal } from '@/components/badge-seal';
import {
  CommunityCard,
  CommunityLoading,
  CommunityMessageCard,
  CommunityMutedText,
  CommunityPill,
  CommunitySection,
  CommunityShell,
  CommunityTextLink,
  DateCard,
  communityNav,
} from '@/components/community-ui';
import { FarmBadgeRow } from '@/components/farm-badge-row';
import { HomeSampleLabel } from '@/components/role-home-ui';
import { CommunityColors, CommunityLayout, CommunityType } from '@/constants/community-theme';
import { usStateName } from '@/constants/us-states';
import type { FarmDetail, FarmDetailProduct, FarmVolunteerOpportunity } from '@/hooks/use-farm-detail';
import type { HomeData } from '@/hooks/use-role-home-data';
import { tokenCount } from '@/utils/wallet';

/** The page lists up to two opportunities; "See all" leads to the rest. */
export const MAX_OPPORTUNITIES = 2;

const spokenDate = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** "3 of 5 spots filled". */
function spotsText(opportunity: FarmVolunteerOpportunity): string {
  return `${opportunity.spotsFilled} of ${opportunity.spotsTotal} spots filled`;
}

/** An opportunity card's label: "Help plant winter greens, Saturday, November 21, 2026, 3 of 5 spots filled". */
export function farmOpportunityLabel(opportunity: FarmVolunteerOpportunity): string {
  return `${opportunity.title}, ${spokenDate.format(new Date(`${opportunity.date}T12:00:00Z`))}, ${spotsText(opportunity)}`;
}

export interface FarmDetailViewProps {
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
  /** Opens an opportunity's page. Undefined for the samples, whose cards aren't real opportunities. */
  onOpenOpportunity?: (opportunityId: string) => void;
  /** Opens the Volunteer tab, narrowed to this farm. */
  onSeeAllOpportunities?: () => void;
}

export function FarmDetailView({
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
  const farm = state.status === 'ready' ? state.data : null;
  // As on the discovery card: an upcoming opportunity with a spot left (decided 2026-11-16).
  const volunteersNeeded = !!farm?.opportunities.some((opportunity) => opportunity.spotsFilled < opportunity.spotsTotal);
  const seals = farm?.badges.flatMap((badge) => (badge.practice ? [badge.practice] : [])) ?? [];

  let body: ReactNode;
  if (state.status === 'loading') {
    body = <CommunityLoading label="Loading farm…" />;
  } else if (state.status === 'error') {
    body = (
      <CommunityMessageCard
        alert
        title="Couldn’t load this farm"
        message="Please try again in a moment."
        action={{ label: 'Retry', onPress: onRetry, tone: 'leaf' }}
      />
    );
  } else if (state.status === 'unavailable') {
    body = <CommunityMessageCard title="Not connected yet" message="Farm details will appear here once farm listings are connected." />;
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

  // Volunteers needed and the seals, close under the name. The seals are
  // decorative: the badges below say the same in words.
  const overview = farm && (volunteersNeeded || seals.length > 0) ? (
    <View style={styles.overview}>
      {volunteersNeeded && <View style={styles.pillRow}><CommunityPill label="Volunteers needed" /></View>}
      {seals.length > 0 && (
        <View style={styles.seals} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {seals.map((practice, index) => <BadgeSeal key={`${practice}-${index}`} practice={practice} />)}
        </View>
      )}
    </View>
  ) : undefined;

  return (
    <CommunityShell
      detail
      onBack={onBack}
      backAccessibilityLabel="Back to farms"
      title={farm?.name}
      subtitle={farm ? `${farm.city}, ${farm.state}` : undefined}
      subtitleAccessibilityLabel={farm ? `${farm.city}, ${usStateName(farm.state)}` : undefined}
      belowTitle={overview}
      // Farms stays selected: this page is part of the Farms destination.
      nav={communityNav('Farms', { onHome, onVolunteer, onWallet })}
    >
      {body}
    </CommunityShell>
  );
}

function FarmDetailContent({
  farm,
  sample,
  onVerifyBadge,
  onOpenOpportunity,
  onSeeAllOpportunities,
}: { farm: FarmDetail; sample: boolean } & Pick<FarmDetailViewProps, 'onVerifyBadge' | 'onOpenOpportunity' | 'onSeeAllOpportunities'>) {
  const shown = farm.opportunities.slice(0, MAX_OPPORTUNITIES);
  // The soonest with a spot left glows, as on the Volunteer tab.
  const soonestOpen = shown.findIndex((opportunity) => opportunity.spotsFilled < opportunity.spotsTotal);

  return (
    <>
      {sample && <HomeSampleLabel />}
      <CommunitySection title="Badges earned">
        {farm.badges.length === 0 ? (
          // TODO(design): no frame for a farm without badges.
          <CommunityMutedText>No badges earned yet.</CommunityMutedText>
        ) : (
          farm.badges.map((badge) => <FarmBadgeRow key={badge.id} badge={badge} onVerify={onVerifyBadge} />)
        )}
      </CommunitySection>

      {/* TODO(design): no frame shows products here; the cards follow the wallet's redeem cards, without the button. */}
      <CommunitySection title="Products">
        {farm.products.length === 0 ? (
          <CommunityMutedText>No products listed yet.</CommunityMutedText>
        ) : (
          <>
            {farm.products.map((product) => <FarmProductCard key={product.id} product={product} />)}
            <CommunityMutedText>Earn this farm’s tokens by volunteering, then redeem them from your Wallet.</CommunityMutedText>
          </>
        )}
      </CommunitySection>

      <CommunitySection title="Volunteer opportunities">
        {shown.length === 0 ? (
          // TODO(design): community-farm-detail-no-volunteering not yet matched; the earlier wording.
          <CommunityCard muted>
            <CommunityMutedText>No open opportunities right now.</CommunityMutedText>
          </CommunityCard>
        ) : (
          <>
            {shown.map((opportunity, index) => {
              const full = opportunity.spotsFilled >= opportunity.spotsTotal;
              return (
                <DateCard
                  key={opportunity.id}
                  date={opportunity.date}
                  title={opportunity.title}
                  lines={[spotsText(opportunity)]}
                  muted={full}
                  highlight={index === soonestOpen}
                  onPress={onOpenOpportunity && (() => onOpenOpportunity(opportunity.id))}
                  accessibilityLabel={farmOpportunityLabel(opportunity)}
                />
              );
            })}
            {onSeeAllOpportunities && (
              <CommunityTextLink label="See all volunteer opportunities" align="right" onPress={onSeeAllOpportunities} />
            )}
          </>
        )}
      </CommunitySection>
    </>
  );
}

/** "Dozen eggs, A dozen farm-fresh eggs., 4 tokens, sold out" */
export function farmProductLabel(product: FarmDetailProduct): string {
  return [product.name, product.description, tokenCount(product.tokenValue), product.soldOut && 'sold out'].filter(Boolean).join(', ');
}

function FarmProductCard({ product }: { product: FarmDetailProduct }) {
  return (
    <View accessible accessibilityLabel={farmProductLabel(product)}>
      <CommunityCard muted={product.soldOut} style={styles.product}>
        <Text style={[CommunityType.subheading, styles.forest]}>{product.name}</Text>
        {product.description && <Text style={[CommunityType.body, styles.gray]}>{product.description}</Text>}
        <Text style={[CommunityType.body, styles.forest]}>
          {product.soldOut ? `${tokenCount(product.tokenValue)} · Sold out` : tokenCount(product.tokenValue)}
        </Text>
      </CommunityCard>
    </View>
  );
}

const styles = StyleSheet.create({
  product: { gap: CommunityLayout.listGap },
  forest: { color: CommunityColors.forest },
  gray: { color: CommunityColors.darkGray },
  overview: { gap: CommunityLayout.cardGap },
  pillRow: { flexDirection: 'row' },
  seals: { flexDirection: 'row', flexWrap: 'wrap', gap: CommunityLayout.sealGap },
});
