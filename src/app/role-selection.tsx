import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  HousePlugIcon,
  SproutHeroIcon,
  UserAdminIcon,
  UserReviewerIcon,
  UsersIcon,
} from '@/components/icons';
import { ThemedText } from '@/components/themed-text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { adminExists } from '@/services/auth-service';

type RoleCardProps = {
  label: string;
  icon: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
};

function RoleCard({ label, icon, onPress, disabled = false }: RoleCardProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.card, { backgroundColor: theme.white, borderColor: theme.gray4 }]}
    >
      <View style={styles.cardContent}>
        <View
          accessible={false}
          importantForAccessibility="no"
          accessibilityElementsHidden
          style={[
            styles.iconBox,
            { backgroundColor: theme.primaryTint, borderColor: theme.borderSubtle },
          ]}
        >
          {icon}
        </View>
        <ThemedText style={[styles.cardLabel, { color: theme.gray1 }]}>{label}</ThemedText>
      </View>
    </Pressable>
  );
}

export default function RoleSelectionScreen() {
  const theme = useTheme();
  const router = useRouter();
  // First-run setup only: the card stays hidden until we know no admin exists.
  const [showAdminCard, setShowAdminCard] = useState(false);

  useEffect(() => {
    let active = true;

    adminExists()
      .then((exists) => {
        if (active) {
          setShowAdminCard(!exists);
        }
      })
      .catch(() => {
        if (active) {
          setShowAdminCard(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.white }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.content}>
          <View style={styles.topSpacer} />
          <View style={styles.hero}>
            <View style={styles.logoContainer}>
              <View
                accessible={false}
                importantForAccessibility="no"
                accessibilityElementsHidden
                style={[
                  styles.logo,
                  { backgroundColor: theme.white, borderColor: theme.borderSubtle },
                ]}
              >
                <SproutHeroIcon />
              </View>
              <ThemedText
                accessibilityRole="header"
                style={[styles.title, { color: theme.black }]}
              >
                Green Leaf
              </ThemedText>
            </View>
            <ThemedText style={[styles.tagline, { color: theme.gray3 }]}>
              Grow trust. Earn recognition.
            </ThemedText>
          </View>
          <View style={[styles.divider, { backgroundColor: theme.borderSubtle }]} />
          <View style={styles.cards}>
            <View style={styles.cardRow}>
              <RoleCard
                label="I'm a Farm"
                icon={<HousePlugIcon />}
                onPress={() => router.push({ pathname: '/register', params: { role: 'farm' } })}
              />
              <RoleCard
                label="I'm a Community Member"
                icon={<UsersIcon />}
                onPress={() =>
                  router.push({ pathname: '/register', params: { role: 'community_member' } })
                }
              />
            </View>
            <View style={styles.cardRow}>
              {showAdminCard ? (
                <RoleCard
                  label="I'm an Administrator"
                  icon={<UserAdminIcon />}
                  onPress={() => router.push('/create-admin')}
                />
              ) : null}
              {/* TODO: inert until the invitation backend exists; reviewers join only by invitation. */}
              <RoleCard disabled label="I'm a Reviewer" icon={<UserReviewerIcon />} />
              {showAdminCard ? null : <View style={styles.cardPlaceholder} />}
            </View>
          </View>
          <View style={styles.flexSpacer} />
          <View style={[styles.footer, { borderTopColor: theme.borderSubtle }]}>
            <ThemedText style={[styles.footerPrompt, { color: theme.gray3 }]}>
              Already have an account?
            </ThemedText>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Log in"
              hitSlop={Spacing.two}
              onPress={() => router.push('/login')}
            >
              <ThemedText style={[styles.footerLink, { color: theme.primary }]}> Log in</ThemedText>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    padding: Spacing.four,
  },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: Sizes.maxAuthWidth,
    alignItems: 'center',
    gap: Spacing.four,
  },
  topSpacer: {
    height: Spacing.three,
  },
  hero: {
    width: '100%',
    alignItems: 'center',
    gap: 12,
  },
  logoContainer: {
    width: '100%',
    alignItems: 'center',
    gap: Spacing.iconGap,
  },
  logo: {
    width: Sizes.logoHero,
    height: Sizes.logoHero,
    borderWidth: 1,
    borderRadius: Radii.logoHero,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...Typography.heading5,
    textAlign: 'center',
  },
  tagline: {
    ...Typography.bodySmall,
    textAlign: 'center',
  },
  divider: {
    width: '100%',
    height: 1,
  },
  cards: {
    width: '100%',
    gap: 12,
  },
  cardRow: {
    flexDirection: 'row',
    gap: 12,
  },
  card: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    height: Sizes.roleCardHeight,
    padding: Spacing.stack,
    // Leaves room for "Administrator" on one line at phone width, as in the prototype.
    paddingRight: Spacing.three,
    borderWidth: 1,
    borderRadius: Radii.card,
  },
  // Same padding and border as a card, so a lone card still takes half the row.
  cardPlaceholder: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    padding: Spacing.stack,
    paddingRight: Spacing.three,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  cardContent: {
    gap: 14,
  },
  iconBox: {
    width: Sizes.roleIconBox,
    height: Sizes.roleIconBox,
    borderWidth: 1,
    borderRadius: Radii.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardLabel: {
    ...Typography.bodyNormalBold,
  },
  flexSpacer: {
    flex: 1,
  },
  footer: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: Spacing.three,
    borderTopWidth: 1,
  },
  footerPrompt: {
    ...Typography.bodySmall,
  },
  footerLink: {
    ...Typography.bodySmallBold,
  },
});
