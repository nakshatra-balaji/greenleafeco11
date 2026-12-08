import { FarmBrandLeaf, WundergrowHero } from '@/components/farm-setup-header';
import { LimeGlow } from '@/components/community-ui';
import { WgFarmIcon, WgUsersIcon } from '@/components/wundergrow-icons';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Sizes, Spacing, Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';

type RoleCardProps = {
  label: string;
  description: string;
  icon: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
};

function RoleCard({ label, description, icon, onPress, disabled = false }: RoleCardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={description}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={styles.iconBox}
      >
        <LimeGlow style={styles.glow} />
        {icon}
      </View>
      <ThemedText style={styles.cardLabel}>{label}</ThemedText>
    </Pressable>
  );
}

export default function RoleSelectionScreen() {
  const router = useRouter();
  const { accountDeleted } = useAuth();

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <WundergrowHero><FarmBrandLeaf /></WundergrowHero>
        <View style={styles.content}>
          {/* TODO(design): the frame has no tagline; the app's is kept. */}
          <ThemedText style={styles.tagline}>Grow trust. Earn recognition.</ThemedText>
          {/* After Delete account (api.md §3.2). TODO(design). */}
          {accountDeleted ? (
            <View
              accessible
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={styles.notice}
            >
              <ThemedText style={styles.noticeText}>
                Your account has been deleted.
              </ThemedText>
            </View>
          ) : null}
          <View style={styles.cards}>
              <RoleCard
                label="I'm a Community Member"
                description="Discover farms and get involved in your community."
                icon={<WgUsersIcon />}
                onPress={() =>
                  router.push({ pathname: '/register', params: { role: 'community_member' } })
                }
              />
              <RoleCard
                label="I'm a Farm"
                description="Set up your farm and share your sustainable practices."
                icon={<WgFarmIcon />}
                onPress={() => router.push({ pathname: '/register', params: { role: 'farm' } })}
              />
          </View>
          <View style={styles.footer}>
            <ThemedText style={styles.footerPrompt}>
              Already have an account?
            </ThemedText>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Log in"
              hitSlop={Spacing.two}
              style={{ minHeight: 48, justifyContent: 'center' }}
              onPress={() => router.push('/login')}
            >
              <ThemedText style={styles.footerLink}> Log in</ThemedText>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Wundergrow.canvas },
  scrollContent: { flexGrow: 1, alignItems: 'center', gap: WundergrowLayout.sectionGap },
  content: { width: '100%', maxWidth: Sizes.maxAuthWidth, paddingHorizontal: 20, paddingBottom: 20, gap: WundergrowLayout.cardGap },
  // Leaves room for the logo, which hangs below the dot grids.
  tagline: { ...WundergrowType.body, color: Wundergrow.darkGray, textAlign: 'center', marginTop: 8 },
  notice: { borderWidth: 1, borderColor: Wundergrow.mist, backgroundColor: Wundergrow.white, borderRadius: WundergrowLayout.cardRadius, padding: WundergrowLayout.cardPadding },
  noticeText: { ...WundergrowType.small, color: Wundergrow.forest },
  cards: { width: '100%', gap: WundergrowLayout.cardGap },
  card: { width: '100%', padding: 20, gap: 12, alignItems: 'flex-start', borderWidth: 1, borderColor: Wundergrow.mist, borderRadius: WundergrowLayout.cardRadius, backgroundColor: Wundergrow.white },
  // TODO(design): no pressed state in the frame; leaf border marks it.
  cardPressed: { borderColor: Wundergrow.leaf },
  iconBox: { width: WundergrowLayout.roleIcon, height: WundergrowLayout.roleIcon, borderRadius: WundergrowLayout.controlRadius, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: Wundergrow.white },
  glow: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  cardLabel: { ...WundergrowType.subheading, color: Wundergrow.forest },
  footer: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' },
  footerPrompt: { ...WundergrowType.small, color: Wundergrow.darkGray },
  footerLink: { ...WundergrowType.small, color: Wundergrow.leaf },
});
