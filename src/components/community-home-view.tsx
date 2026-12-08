// Community member home (Figma community-home). Presentation only: it renders
// the props it's given; data loading is in community-home.tsx and
// use-role-home-data.ts.

import { StyleSheet, View } from 'react-native';

import {
  CommunityHeaderActions,
  CommunityLoading,
  CommunityMessageCard,
  CommunitySection,
  CommunityShell,
  CommunityTextLink,
  DateCard,
  DateCardGrid,
  GlowNumber,
  communityNav,
} from '@/components/community-ui';
import { HomeSampleLabel, type NotificationControl } from '@/components/role-home-ui';
import { CommunityLayout } from '@/constants/community-theme';
import type { CommunityHomeData, HomeData } from '@/hooks/use-role-home-data';
import { formatCount, formatTokenAmount } from '@/utils/home-format';
import { spokenDate } from '@/utils/volunteer';

type Signup = CommunityHomeData['signups'][number];

/** Each standing in words, never color alone (plan entry 5.3), with the farm's reason. */
export function signupStatusText(signup: Pick<Signup, 'status' | 'reason' | 'tokensEarned'>): string {
  switch (signup.status) {
    case 'upcoming':
      return 'Upcoming';
    case 'awaiting_confirmation':
      return 'Awaiting confirmation';
    case 'completed':
      return signup.tokensEarned == null ? 'Completed' : `Completed, ${formatTokenAmount(signup.tokensEarned)} tokens`;
    case 'not_completed':
      return signup.reason ? `Not completed: ${signup.reason}` : 'Not completed';
    case 'cancelled_by_farm':
      return signup.reason ? `Cancelled by the farm: ${signup.reason}` : 'Cancelled by the farm';
  }
}

/** "Hi, Maria 👋", with the first name. */
export function greeting(name: string): string {
  const first = name.trim().split(/\s+/)[0];
  return first ? `Hi, ${first} 👋` : 'Hi 👋';
}

/** The soonest upcoming signup glows (Figma's first card). */
function soonestUpcoming(signups: Signup[]): string | undefined {
  return signups
    .filter((signup) => signup.status === 'upcoming')
    .reduce<Signup | undefined>((soonest, signup) => (!soonest || signup.date < soonest.date ? signup : soonest), undefined)?.id;
}

export interface CommunityHomeViewProps {
  name: string;
  state: HomeData<CommunityHomeData>;
  /** Loads the tokens and signups again, after an error. */
  onRetry?: () => void;
  onOpenFarms?: () => void;
  /** Opens the Volunteer tab (See all Opportunities, and the bottom bar). */
  onOpenVolunteer?: () => void;
  onOpenWallet?: () => void;
  /** Opens one of the member's signups. */
  onOpenSignup?: (id: string) => void;
  /** The header's profile icon: name, email, Sign out, and Delete account. */
  onOpenProfile?: () => void;
  notifications?: NotificationControl;
}

export function CommunityHomeView({
  name,
  state,
  onRetry,
  onOpenFarms,
  onOpenVolunteer,
  onOpenWallet,
  onOpenSignup,
  onOpenProfile,
  notifications,
}: CommunityHomeViewProps) {
  return (
    <CommunityShell
      title={greeting(name)}
      headerRight={<CommunityHeaderActions notifications={notifications} onOpenProfile={onOpenProfile} />}
      nav={communityNav('Home', { onFarms: onOpenFarms, onVolunteer: onOpenVolunteer, onWallet: onOpenWallet })}
    >
      {state.status === 'loading' && <CommunityLoading />}
      {state.status === 'error' && (
        <CommunityMessageCard
          alert
          title="Couldn’t load your home"
          message={state.message}
          action={onRetry && { label: 'Retry', onPress: onRetry }}
        />
      )}
      {state.status === 'unavailable' && (
        <CommunityMessageCard title="Not connected yet" message="Your tokens and volunteering will appear here once they're connected." />
      )}
      {state.status === 'ready' && (
        <>
          {state.sample && <HomeSampleLabel />}
          <GlowNumber size="total" value={formatCount(state.data.tokenBalance)} label="tokens in wallet" />
          <MyVolunteering signups={state.data.signups} onOpenSignup={onOpenSignup} onOpenVolunteer={onOpenVolunteer} />
        </>
      )}
    </CommunityShell>
  );
}

function MyVolunteering({ signups, onOpenSignup, onOpenVolunteer }: {
  signups: Signup[];
  onOpenSignup?: (id: string) => void;
  onOpenVolunteer?: () => void;
}) {
  const glowing = soonestUpcoming(signups);
  return (
    <CommunitySection small title="My volunteering">
      {signups.length === 0 ? (
        <CommunityMessageCard
          title="Nothing planned yet"
          message="You haven't signed up for any opportunities yet."
          action={onOpenVolunteer && { label: 'Find opportunities', onPress: onOpenVolunteer, tone: 'leaf' }}
        />
      ) : (
        <View style={styles.list}>
          <DateCardGrid>
            {signups.map((signup) => {
              const status = signupStatusText(signup);
              return (
                <DateCard
                  key={signup.id}
                  compact
                  date={signup.day}
                  title={signup.title}
                  lines={[signup.farmName]}
                  status={status}
                  muted={signup.status !== 'upcoming'}
                  highlight={signup.id === glowing}
                  onPress={onOpenSignup && (() => onOpenSignup(signup.id))}
                  accessibilityLabel={[signup.title, signup.farmName, spokenDate(signup.day), status].join(', ')}
                />
              );
            })}
          </DateCardGrid>
          {onOpenVolunteer && <CommunityTextLink align="right" label="See all Opportunities" onPress={onOpenVolunteer} />}
        </View>
      )}
    </CommunitySection>
  );
}

const styles = StyleSheet.create({
  list: { gap: CommunityLayout.listGap },
});
