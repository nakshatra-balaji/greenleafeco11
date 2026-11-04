import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  HousePlugIcon,
  SproutHeroIcon,
  UsersIcon,
} from '@/components/icons';
import { ThemedText } from '@/components/themed-text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';

type RoleCardProps = {
  label: string;
  description: string;
  icon: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
};

function RoleCard({ label, description, icon, onPress, disabled = false }: RoleCardProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={description}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.card, {
        backgroundColor: pressed ? theme.primaryTint : theme.white,
        borderColor: pressed ? theme.primary : theme.borderSubtle,
      }]}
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
        <View style={styles.cardText}>
          <ThemedText style={[styles.cardLabel, { color: theme.gray1 }]}>{label}</ThemedText>
          <ThemedText style={[styles.cardDescription, { color: theme.gray2 }]}>{description}</ThemedText>
        </View>
        <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <ThemedText style={{ fontSize: 28, color: theme.primary }}>›</ThemedText>
        </View>
      </View>
    </Pressable>
  );
}

export default function RoleSelectionScreen() {
  const theme = useTheme();
  const router = useRouter();
  const auth = useAuth();
  const signedIn = auth.status === 'signedIn';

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
          </View>
          <View style={[styles.divider, { backgroundColor: theme.borderSubtle }]} />
          <ThemedText accessibilityRole="header" style={[styles.joinHeading, { color: theme.gray1 }]}>
            How would you like to join?
          </ThemedText>
          <View style={styles.cards}>
              <RoleCard
                label="I'm a Farm"
                description="Set up your farm and share your sustainable practices."
                icon={<HousePlugIcon />}
                onPress={() => signedIn
                  ? router.push('/home')
                  : router.push({ pathname: '/register', params: { role: 'farm' } })}
              />
              <RoleCard
                label="I'm a Community Member"
                description="Discover farms and get involved in your community."
                icon={<UsersIcon />}
                onPress={() =>
                  signedIn ? router.push('/home') : router.push({ pathname: '/register', params: { role: 'community_member' } })
                }
              />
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
              onPress={() => router.push(signedIn ? '/home' : '/login')}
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
  divider: {
    width: '100%',
    height: 1,
  },
  cards: {
    width: '100%',
    gap: 12,
  },
  joinHeading: {
    ...Typography.bodyNormalBold,
    textAlign: 'center',
  },
  card: {
    width: '100%',
    padding: Spacing.stack,
    borderWidth: 1,
    borderRadius: Radii.card,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  cardText: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.one,
  },
  cardDescription: {
    ...Typography.bodySmall,
  },
  iconBox: {
    flexShrink: 0,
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
    flexWrap: 'wrap',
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
