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
import { Sizes, Spacing, Typography } from '@/constants/theme';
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
          <ThemedText style={[styles.cardLabel, { color: theme.forest }]}>{label}</ThemedText>

        </View>

      </View>
    </Pressable>
  );
}

export default function RoleSelectionScreen() {
  const theme = useTheme();
  const router = useRouter();

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.canvas }]}>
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
                style={[styles.title, { color: theme.forest }]}
              >
                Green Leaf
              </ThemedText>
            </View>
          </View>
          <ThemedText style={[styles.tagline, { color: theme.gray2 }]}>Grow trust. Earn recognition.</ThemedText>
          <View style={[styles.divider, { backgroundColor: theme.borderSubtle }]} />
          <View style={styles.cards}>
              <RoleCard
                label="I'm a Community Member"
                description="Discover farms and get involved in your community."
                icon={<UsersIcon />}
                onPress={() =>
                  router.push({ pathname: '/register', params: { role: 'community_member' } })
                }
              />
              <RoleCard
                label="I'm a Farmer"
                description="Set up your farm and share your sustainable practices."
                icon={<HousePlugIcon />}
                onPress={() => router.push({ pathname: '/register', params: { role: 'farm' } })}
              />
          </View>
          <View style={[styles.footer, { borderTopColor: theme.borderSubtle }]}>
            <ThemedText style={[styles.footerPrompt, { color: theme.gray3 }]}>
              Already have an account?
            </ThemedText>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Log in"
              hitSlop={Spacing.two}
              style={{ minHeight: 48, justifyContent: 'center' }}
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
    flexGrow: 1,
    width: '100%',
    maxWidth: Sizes.maxAuthWidth,
    alignItems: 'center',
    gap: 24,
  },
  topSpacer: {
    height: 18,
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
    borderWidth: 0,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...Typography.heading5,
    textAlign: 'center',
  },
  tagline: {
    ...Typography.homeBody,
    textAlign: 'center',
    marginTop: -8,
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
    ...Typography.homeTitle,
    textAlign: 'center',
  },
  card: {
    width: '100%',
    padding: Spacing.stack,
    borderWidth: 1,
    borderRadius: 24,
  },
  cardContent: {
    alignItems: 'flex-start',
    gap: 16,
  },
  cardText: {
    width: '100%',
    minWidth: 0,
    gap: Spacing.one,
  },
  cardDescription: {
    ...Typography.homeSmall,
  },
  iconBox: {
    flexShrink: 0,
    width: Sizes.roleIconBox,
    height: Sizes.roleIconBox,
    borderWidth: 0,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardLabel: {
    ...Typography.homeTitle,
  },
  flexSpacer: {
    flex: 1,
  },
  footer: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: Spacing.three,
    borderTopWidth: 1,
  },
  footerPrompt: {
    ...Typography.homeSmall,
  },
  footerLink: {
    ...Typography.homeSmall,
  },
});
