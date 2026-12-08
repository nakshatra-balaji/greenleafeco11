// Shared presentational pieces for the community, reviewer, and admin homes
// (Figma community-home, reviewer-home, admin-home). Nothing here loads data.

import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { ErrorBanner } from '@/components/error-banner';
import { BellIcon, ChevronLeftIcon, HomePlantIcon, HomeRowLeafIcon } from '@/components/icons';
import { ReviewerLayout } from '@/constants/reviewer-layout';
import { HomeLayout, MobileLayout, Radii, Sizes, Typography } from '@/constants/theme';
import type { HomeData } from '@/hooks/use-role-home-data';
import { useTheme } from '@/hooks/use-theme';

/** The community home is fully rounded; the reviewer and admin homes use the staff radius. */
export type HomeVariant = 'community' | 'staff' | 'reviewer';

function radiusFor(variant: HomeVariant) {
  if (variant === 'reviewer') return { card: 24, control: Radii.round };
  return variant === 'community'
    ? { card: Radii.homeCommunity, control: Radii.round }
    : { card: Radii.homeStaff, control: Radii.homeStaff };
}

export interface HomeNavItem {
  label: string;
  icon: ReactNode;
  selected?: boolean;
  /** Opens the destination. Without it, an unselected item is disabled (its screen isn't built). */
  onPress?: () => void;
}

export interface NotificationControl {
  unreadCount: number;
  onPress: () => void;
}

/**
 * `fixedHeader` keeps the app bar above the scrolling content. `sticky` splits
 * the content into what scrolls away (`above`), a region that sticks under the
 * header once it reaches the top (`header`), and the rest (`children`).
 */
export function HomeShell({
  variant,
  name,
  nav,
  children,
  fixedHeader = false,
  pageTitle,
  pageCaption,
  sticky,
  toast,
  aboveNav,
  keyboardShouldPersistTaps,
  notifications,
}: {
  variant: HomeVariant;
  name: string;
  nav: HomeNavItem[];
  children: ReactNode;
  fixedHeader?: boolean;
  /** Shows a page title in the header instead of the welcome line (Figma community-farms and the reviewer tabs). */
  pageTitle?: string;
  pageCaption?: string;
  sticky?: { above?: ReactNode; header: ReactNode };
  /** Shown at the bottom, above the nav (ui-spec §3.11 Toast). */
  toast?: ReactNode;
  /** A control that sits right-aligned above the nav, like the discovery Map pill. */
  aboveNav?: ReactNode;
  keyboardShouldPersistTaps?: 'never' | 'always' | 'handled';
  /** Enables the app-bar bell and shows its unread count. */
  notifications?: NotificationControl;
}) {
  const theme = useTheme();
  const header = <HomeHeader variant={variant} name={name} pageTitle={pageTitle} pageCaption={pageCaption} notifications={notifications} />;

  // ScrollView's stickyHeaderIndices count its direct children, so the
  // sections are an array rather than a fragment.
  const sections = sticky
    ? [
        <View key="above" style={[styles.column, styles.section, styles.sectionFirst, variant === 'reviewer' && styles.reviewerSection]}>
          {sticky.above}
        </View>,
        <View key="sticky" style={[styles.column, styles.section, styles.stickySection, variant === 'reviewer' && styles.reviewerSection, { backgroundColor: theme.canvas }]}>
          {sticky.header}
        </View>,
        <View key="rest" style={[styles.column, styles.section, styles.sectionLast, variant === 'reviewer' && styles.reviewerSection]}>
          {children}
        </View>,
      ]
    : [
        <View key="content" style={styles.column}>
          <View style={[styles.content, variant === 'reviewer' && styles.reviewerContent]}>{children}</View>
        </View>,
      ];
  const scrollChildren = fixedHeader ? sections : [<View key="header" style={styles.column}>{header}</View>, ...sections];
  const stickyIndex = sticky ? scrollChildren.findIndex((child) => child.key === 'sticky') : -1;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.canvas }]}>
      {fixedHeader && <View style={[styles.column, styles.fixedHeader]}>{header}</View>}
      <ScrollView
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        // ScrollView wraps a sticky child in its own view, so sections stretch
        // and center themselves rather than relying on alignItems.
        contentContainerStyle={sticky ? styles.stickyScroll : styles.scroll}
        stickyHeaderIndices={stickyIndex >= 0 ? [stickyIndex] : undefined}
      >
        {scrollChildren}
      </ScrollView>
      {toast && <View style={[styles.column, styles.toast]}>{toast}</View>}
      {aboveNav && <View style={[styles.column, styles.aboveNav]}>{aboveNav}</View>}
      {nav.length > 0 && <HomeNav variant={variant} items={nav} />}
    </SafeAreaView>
  );
}

/**
 * The app bar. With `pageTitle` it shows the page title instead of the welcome
 * line. The notification bell is opt-in so it appears only on a home screen
 * that supplies a working notification control.
 */
export function HomeHeader({
  variant,
  name,
  pageTitle,
  pageCaption,
  notifications,
}: {
  variant: HomeVariant;
  name?: string;
  pageTitle?: string;
  pageCaption?: string;
  notifications?: NotificationControl;
}) {
  const theme = useTheme();
  const radius = radiusFor(variant);
  return (
    <View style={[styles.header, variant === 'reviewer' && styles.reviewerHeader, { backgroundColor: theme.mist, borderRadius: radius.card }]}>
      {variant !== 'staff' && (
        // Figma "Mode-aware Mist gradient": mist fading to white.
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="homeHeaderGradient" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={theme.mist} />
              <Stop offset="1" stopColor={theme.white} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" rx={radius.card} fill="url(#homeHeaderGradient)" />
        </Svg>
      )}
      <View style={styles.brand}>
        <View style={[styles.leafMark, { backgroundColor: theme.white, borderRadius: radius.control }]}>
          <HomePlantIcon />
        </View>
        <Text accessibilityRole="header" style={[Typography.homeTitle, { color: theme.forest }]}>
          Green Leaf
        </Text>
        {variant === 'reviewer' && <View style={[styles.roleTag, { backgroundColor: theme.accent }]}><Text style={[Typography.homeSmall, { color: theme.forest }]}>Reviewer</Text></View>}
      </View>
      {pageTitle && variant === 'reviewer' ? (
        <View style={styles.identity}>
          <View style={styles.grow}>
            <Text style={[Typography.homeCaption, { color: theme.gray2 }]}>{pageTitle === 'Profile' ? 'Your account' : pageTitle === 'Criteria' || pageTitle === 'Criterion details' ? 'Review reference' : 'Evidence review'}</Text>
            <Text accessibilityRole="header" style={[Typography.homeTitle, { color: theme.forest }]}>{pageTitle}</Text>
          </View>
          {notifications && <NotificationsButton notifications={notifications} />}
        </View>
      ) : pageTitle ? (
        // TODO(design): ui-spec §3.11 gives Calm headers a "Your workspace" line and a
        // role tag; the detail frames leave the caption blank and show no role tag or bell.
        <View style={styles.identity}>
          <View style={styles.grow}>
            {pageCaption && <Text style={[Typography.homeCaption, { color: theme.forest }]}>{pageCaption}</Text>}
            <Text accessibilityRole="header" style={[variant === 'community' ? Typography.heading5 : Typography.homeTitle, { color: theme.forest }]}>
              {pageTitle}
            </Text>
          </View>
          {notifications && <NotificationsButton notifications={notifications} />}
        </View>
      ) : (
        <View style={styles.identity}>
          <View style={styles.grow}>
            <Text style={[Typography.homeCaption, { color: theme.gray2 }]}>Welcome back,</Text>
            <Text style={[Typography.homeTitle, { color: theme.forest }]}>{name}</Text>
          </View>
          {notifications && <NotificationsButton notifications={notifications} />}
        </View>
      )}
    </View>
  );
}

function NotificationsButton({ notifications }: { notifications?: NotificationControl }) {
  const theme = useTheme();
  const count = Math.max(0, notifications?.unreadCount ?? 0);
  const label = count > 0 ? `Notifications, ${count} unread` : 'Notifications';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={!notifications}
      accessibilityState={{ disabled: !notifications }} onPress={notifications?.onPress} style={styles.iconBox}>
      <BellIcon />
      {count > 0 && <View style={[styles.notificationBadge, { backgroundColor: theme.danger }]}>
        <Text style={[styles.notificationBadgeText, { color: theme.white }]}>{count > 99 ? '99+' : count}</Text>
      </View>}
    </Pressable>
  );
}

function HomeNav({ variant, items }: { variant: HomeVariant; items: HomeNavItem[] }) {
  const theme = useTheme();
  const radius = radiusFor(variant);

  return (
    <View style={styles.navArea}>
      <View
        accessibilityRole="tablist"
        accessibilityLabel="Main navigation"
        style={[
          styles.nav,
          variant === 'reviewer' && { height: undefined, minHeight: Sizes.homeNav },
          {
            backgroundColor: theme.white,
            borderRadius: radius.control,
            shadowColor: theme.navShadow,
          },
          variant === 'staff' && { borderTopWidth: Sizes.hairline, borderColor: theme.borderSubtle },
        ]}
      >
        {items.map((item) => {
          // A destination whose screen isn't built has no onPress and is disabled.
          const disabled = !item.selected && !item.onPress;
          return (
            <Pressable
              key={item.label}
              accessibilityRole="tab"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: !!item.selected, disabled }}
              disabled={disabled}
              // A selected item may still act: the reviewer's Home and Criteria return to their first view.
              onPress={item.onPress}
              style={({ pressed }) => [styles.navItem, { opacity: pressed ? 0.8 : 1, minHeight: MobileLayout.minTouchTarget, borderRadius: radius.control, backgroundColor: item.selected ? theme.forest : theme.white }]}
            >
              {/* TODO(design): §3.1's disabled look is a gray-5 fill and grey label; a grey
                  fill would read as selected in the nav, so disabled items dim instead. */}
              <View style={[styles.iconBox, disabled && styles.navDisabledIcon]}>{item.icon}</View>
              <Text
                style={[
                  Typography.homeCaption,
                  item.selected && variant === 'staff' && styles.bold,
                  { color: item.selected ? (variant === 'reviewer' ? theme.accent : theme.white) : disabled ? theme.gray3 : theme.gray2 },
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function HomeCard({ variant, style, children }: { variant: HomeVariant; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.white, borderColor: theme.borderSubtle, borderRadius: radiusFor(variant).card }, style]}>
      {children}
    </View>
  );
}

export function HomeSectionTitle({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <Text accessibilityRole="header" style={[Typography.homeTitle, { color: theme.forest }]}>
      {children}
    </Text>
  );
}

/** A list row with a leaf icon and a chevron. Without `onPress` it isn't interactive yet. */
export function HomeListRow({
  variant,
  title,
  subtitle,
  onPress,
  tall = false,
}: {
  variant: HomeVariant;
  title: string;
  subtitle: string;
  onPress?: () => void;
  tall?: boolean;
}) {
  const theme = useTheme();
  const radius = radiusFor(variant);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${subtitle}`}
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      style={[
        styles.row,
        tall ? styles.queueRow : styles.listRow,
        { backgroundColor: theme.white, borderColor: theme.borderSubtle, borderRadius: radius.card },
      ]}
    >
      <View style={[styles.leadingIcon, { backgroundColor: theme.mist, borderRadius: radius.control }]}>
        <HomeRowLeafIcon />
      </View>
      <View style={[styles.grow, styles.rowText]}>
        <Text style={[Typography.homeBody, { color: theme.forest }]}>{title}</Text>
        <Text style={[Typography.homeCaption, { color: theme.gray2 }]}>{subtitle}</Text>
      </View>
      <View style={styles.chevron}>
        <ChevronLeftIcon />
      </View>
    </Pressable>
  );
}

/** Primary (green) or secondary (lime) action. Disabled actions use the ui-spec §3.1 disabled look. */
export function HomeActionButton({
  variant,
  label,
  tone = 'primary',
  onPress,
  style,
}: {
  variant: HomeVariant;
  label: string;
  /**
   * `primaryDarkLabel`: Leaf fill with a Forest label, as in the reviewer queue frames (ui-spec §9, item 10).
   * `danger` and `warning`: the Destructive and Warning buttons (ui-spec §3.1, Provisional).
   * `primary` and `danger` put white text on fills that fail 4.5:1 (ui-spec §5).
   */
  tone?: 'primary' | 'primaryDarkLabel' | 'secondary' | 'danger' | 'warning';
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const disabled = !onPress;
  const fills = { primary: theme.primary, primaryDarkLabel: theme.primary, secondary: theme.accent, danger: theme.danger, warning: theme.warning };
  const background = disabled ? theme.gray5 : fills[tone];
  const color = disabled ? theme.gray3 : tone === 'primary' || tone === 'danger' ? theme.white : theme.forest;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.action, variant === 'reviewer' && { minHeight: ReviewerLayout.buttonHeight }, { backgroundColor: background, borderRadius: radiusFor(variant).control, opacity: pressed && !disabled ? 0.8 : 1 }, style]}
    >
      <Text style={[Typography.homeButton, styles.centered, { color }]}>{label}</Text>
    </Pressable>
  );
}

/** A green text link; without `onPress` it isn't interactive yet. */
export function HomeTextLink({ label, onPress }: { label: string; onPress?: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      style={styles.link}
    >
      <Text style={[Typography.homeSmall, { color: theme.primary }]}>{label}</Text>
    </Pressable>
  );
}

/** The label on every screen that shows sample data (GLE-138 pattern). */
export function HomeSampleLabel({ children = 'Sample data · not connected to Green Leaf records yet' }: { children?: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.sampleLabel, { backgroundColor: theme.chipBackground, borderRadius: Radii.homeStaff }]}>
      <Text style={[Typography.homeCaption, { color: theme.gray3 }]}>{children}</Text>
    </View>
  );
}

/** One line of muted text, for empty and not-connected sections (ui-spec §8). */
export function HomeMutedText({ children }: { children: string }) {
  const theme = useTheme();
  return <Text style={[Typography.homeSmall, { color: theme.gray3 }]}>{children}</Text>;
}

/**
 * Renders a home's loading, error, and not-connected states, or its content.
 * A sample-data label sits above sample content so it can't pass for records.
 */
export function HomeDataState<T>({
  variant,
  state,
  unavailableMessage,
  children,
}: {
  variant: HomeVariant;
  state: HomeData<T>;
  unavailableMessage: string;
  children: (data: T) => ReactNode;
}) {
  const theme = useTheme();
  switch (state.status) {
    case 'loading':
      return (
        <HomeCard variant={variant}>
          <HomeMutedText>Loading…</HomeMutedText>
        </HomeCard>
      );
    case 'error':
      return <ErrorBanner message={state.message} />;
    case 'unavailable':
      return (
        <HomeCard variant={variant}>
          <HomeMutedText>{unavailableMessage}</HomeMutedText>
        </HomeCard>
      );
    case 'ready':
      return (
        <>
          {state.sample && (
            <View style={[styles.sampleLabel, { backgroundColor: theme.chipBackground, borderRadius: radiusFor(variant).control }]}>
              <Text style={[Typography.homeCaption, { color: theme.gray2 }]}>
                Sample data · not connected to Green Leaf records yet
              </Text>
            </View>
          )}
          {children(state.data)}
        </>
      );
  }
}

export function HomeSignOut({ signingOut, error, onSignOut, onDeleteAccount }: {
  signingOut: boolean;
  error: string | null;
  onSignOut: () => void;
  onDeleteAccount?: () => void;
}) {
  return (
    // TODO(design): the homes have no account section yet; Sign out, and Delete account, sit at the end of the page.
    <View style={styles.signOut}>
      <HomeTextLink label={signingOut ? 'Signing out…' : 'Sign out'} onPress={signingOut ? undefined : onSignOut} />
      {error && <ErrorBanner message={error} />}
      {onDeleteAccount && <HomeTextLink label="Delete account" onPress={signingOut ? undefined : onDeleteAccount} />}
    </View>
  );
}

const styles = StyleSheet.create({
  reviewerContent: { padding: ReviewerLayout.pagePadding, gap: ReviewerLayout.sectionGap },
  reviewerSection: { paddingHorizontal: ReviewerLayout.pagePadding, gap: ReviewerLayout.sectionGap },
  reviewerHeader: { paddingHorizontal: ReviewerLayout.pagePadding, paddingVertical: 16, gap: 16 },
  screen: { flex: 1 },
  scroll: { flexGrow: 1, alignItems: 'center' },
  column: { width: '100%', maxWidth: MobileLayout.contentWidth },
  header: {
    minHeight: Sizes.homeHeader,
    paddingHorizontal: HomeLayout.headerPaddingX,
    paddingVertical: HomeLayout.headerPaddingY,
    gap: HomeLayout.headerPaddingY,
    overflow: 'hidden',
  },
  roleTag: { marginLeft: 'auto', borderRadius: Radii.round, paddingHorizontal: 14, paddingVertical: 8 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.itemGap },
  leafMark: { width: Sizes.logo, height: Sizes.logo, alignItems: 'center', justifyContent: 'center' },
  identity: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.itemGap },
  grow: { flex: 1, minWidth: 0 },
  iconBox: { width: Sizes.homeIcon, height: Sizes.homeIcon, alignItems: 'center', justifyContent: 'center' },
  notificationBadge: { position: 'absolute', top: -8, right: -10, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  notificationBadgeText: { fontSize: 10, lineHeight: 12, fontWeight: '700' },
  content: {
    paddingHorizontal: MobileLayout.pagePadding,
    paddingVertical: HomeLayout.contentPaddingY,
    gap: HomeLayout.sectionGap,
  },
  fixedHeader: { alignSelf: 'center' },
  stickyScroll: { flexGrow: 1 },
  section: { alignSelf: 'center', paddingHorizontal: MobileLayout.pagePadding, gap: HomeLayout.sectionGap },
  sectionFirst: { paddingTop: HomeLayout.contentPaddingY },
  // The sticky region pads itself so cards scrolling beneath it don't show through the gap.
  stickySection: { paddingVertical: HomeLayout.queueGap, gap: HomeLayout.queueGap },
  sectionLast: { paddingBottom: HomeLayout.contentPaddingY },
  aboveNav: { alignSelf: 'center', alignItems: 'flex-end', paddingHorizontal: MobileLayout.pagePadding, paddingBottom: HomeLayout.itemGap },
  navDisabledIcon: { opacity: 0.4 },
  toast: { alignSelf: 'center', paddingHorizontal: MobileLayout.pagePadding, paddingBottom: HomeLayout.itemGap },
  navArea: { alignItems: 'center', paddingHorizontal: HomeLayout.navInset },
  nav: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: MobileLayout.contentWidth - HomeLayout.navInset * 2,
    height: Sizes.homeNav,
    padding: HomeLayout.navPadding,
    gap: HomeLayout.textGap,
    marginBottom: HomeLayout.navInset,
    shadowOffset: { width: 0, height: HomeLayout.navShadowOffsetY },
    shadowOpacity: 1,
    shadowRadius: HomeLayout.navShadowRadius,
    elevation: HomeLayout.navShadowOffsetY,
  },
  navItem: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: HomeLayout.textGap },
  bold: { fontWeight: '700' },
  card: { borderWidth: Sizes.hairline, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.cardPadding, borderWidth: Sizes.hairline },
  listRow: { minHeight: Sizes.homeRow, paddingHorizontal: HomeLayout.rowPadding, paddingVertical: HomeLayout.itemGap },
  queueRow: { minHeight: Sizes.homeQueueRow, padding: HomeLayout.rowPadding },
  leadingIcon: { width: Sizes.roleIconBox, height: Sizes.roleIconBox, alignItems: 'center', justifyContent: 'center' },
  rowText: { gap: HomeLayout.textGap },
  chevron: { width: Sizes.homeChevron, height: Sizes.homeChevron, transform: [{ rotate: '180deg' }] },
  action: { minHeight: Sizes.homeButton, alignItems: 'center', justifyContent: 'center', paddingHorizontal: HomeLayout.rowPadding },
  centered: { textAlign: 'center' },
  link: { alignSelf: 'flex-start', minHeight: MobileLayout.minTouchTarget, justifyContent: 'center' },
  sampleLabel: { alignSelf: 'flex-start', paddingHorizontal: HomeLayout.cardPadding, paddingVertical: HomeLayout.textGap },
  signOut: { gap: HomeLayout.itemGap },
});
