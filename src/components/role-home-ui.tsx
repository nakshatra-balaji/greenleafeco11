// Shared presentational pieces for the community, reviewer, and admin homes
// (Figma community-home, reviewer-home, admin-home). Nothing here loads data.

import { type ReactNode, useId } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { LimeGlow } from '@/components/community-ui';
import { ErrorBanner } from '@/components/error-banner';
import { BellIcon, ChevronLeftIcon, HomePlantIcon, HomeRowLeafIcon, NavProfileIcon } from '@/components/icons';
import { ReviewerLayout } from '@/constants/reviewer-layout';
import { HomeLayout, MobileLayout, Radii, ReviewerTypography, Sizes, Typography, Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
import type { HomeData } from '@/hooks/use-role-home-data';
import { useTheme } from '@/hooks/use-theme';

/** The community home is fully rounded; the reviewer home has its own look; `staff` is the admin screens' wundergrow look. */
export type HomeVariant = 'community' | 'staff' | 'reviewer';

function radiusFor(variant: HomeVariant) {
  if (variant === 'reviewer') return { card: 24, control: Radii.round };
  return variant === 'community'
    ? { card: Radii.homeCommunity, control: Radii.round }
    : { card: WundergrowLayout.cardRadius, control: WundergrowLayout.controlRadius };
}

function canvasFor(variant: HomeVariant, theme: ReturnType<typeof useTheme>) {
  if (variant === 'reviewer') return theme.reviewerCanvas;
  return variant === 'staff' ? Wundergrow.canvas : theme.canvas;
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

export interface AccountControl {
  onPress: () => void;
  selected?: boolean;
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
  account,
  bare = false,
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
  /** Reviewer account button shown in the top-right app bar. */
  account?: AccountControl;
  /** No app bar: the screen draws its own title (Figma admin-home). */
  bare?: boolean;
}) {
  const theme = useTheme();
  const header = bare ? null : <HomeHeader variant={variant} name={name} pageTitle={pageTitle} pageCaption={pageCaption} notifications={notifications} account={account} />;

  // ScrollView's stickyHeaderIndices count its direct children, so the
  // sections are an array rather than a fragment.
  const sections = sticky
    ? [
        <View key="above" style={[styles.column, styles.section, styles.sectionFirst, variant === 'reviewer' && styles.reviewerSection, variant === 'reviewer' && styles.reviewerSectionFirst]}>
          {sticky.above}
        </View>,
        <View key="sticky" style={[styles.column, styles.section, styles.stickySection, variant === 'reviewer' && styles.reviewerSection, { backgroundColor: canvasFor(variant, theme) }]}>
          {sticky.header}
        </View>,
        <View key="rest" style={[styles.column, styles.section, styles.sectionLast, variant === 'reviewer' && styles.reviewerSection]}>
          {children}
        </View>,
      ]
    : [
        <View key="content" style={styles.column}>
          <View style={[styles.content, variant === 'reviewer' && styles.reviewerContent, variant === 'staff' && styles.staffContent]}>{children}</View>
        </View>,
      ];
  const scrollChildren = fixedHeader || !header ? sections : [<View key="header" style={styles.column}>{header}</View>, ...sections];
  const stickyIndex = sticky ? scrollChildren.findIndex((child) => child.key === 'sticky') : -1;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: canvasFor(variant, theme) }]}>
      {fixedHeader && header && <View style={[styles.column, styles.fixedHeader]}>{header}</View>}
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
  account,
}: {
  variant: HomeVariant;
  name?: string;
  pageTitle?: string;
  pageCaption?: string;
  notifications?: NotificationControl;
  account?: AccountControl;
}) {
  const theme = useTheme();
  const radius = radiusFor(variant);
  return (
    <View style={[styles.header, variant === 'reviewer' && styles.reviewerHeader, { backgroundColor: variant === 'reviewer' ? theme.reviewerCanvas : variant === 'staff' ? Wundergrow.canvas : theme.mist, borderRadius: radius.card }]}>
      {variant !== 'staff' && variant !== 'reviewer' && (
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
      {variant !== 'reviewer' && <View style={styles.brand}>
        {/* TODO(design): the admin frames still draw the old leaf mark; the logo isn't replaced here. */}
        <View style={[styles.leafMark, variant === 'staff'
          ? { backgroundColor: Wundergrow.white, borderColor: Wundergrow.mist, borderWidth: Sizes.hairline, borderRadius: Radii.logo }
          : { backgroundColor: theme.white, borderRadius: radius.control }]}>
          <HomePlantIcon />
        </View>
        <Text accessibilityRole="header" style={variant === 'staff' ? [WundergrowType.body, { color: Wundergrow.forest }] : [Typography.homeTitle, { color: theme.forest }]}>
          {variant === 'staff' ? 'wundergrow' : 'Green Leaf'}
        </Text>
      </View>}
      {pageTitle && variant === 'reviewer' ? (
        <View style={styles.identity}>
          <View style={styles.grow}>
            <Text style={[ReviewerTypography.caption, { color: theme.reviewerMuted }]}>{pageTitle === 'Profile' ? 'Your account' : pageTitle === 'Criteria' ? 'Review reference' : pageTitle === 'Criterion details' ? 'Criteria / Review reference' : '\u200b'}</Text>
            <Text accessibilityRole="header" style={[pageTitle === 'Profile' || pageTitle === 'Criteria' ? ReviewerTypography.pageTitle : ReviewerTypography.detailTitle, { color: theme.reviewerForest }]}>{pageTitle}</Text>
          </View>
          {account && <ReviewerAccountButton account={account} />}
        </View>
      ) : pageTitle ? (
        // TODO(design): ui-spec §3.11 gives Calm headers a "Your workspace" line and a
        // role tag; the detail frames leave the caption blank and show no role tag or bell.
        <View style={styles.identity}>
          <View style={styles.grow}>
            {pageCaption && <Text style={variant === 'staff' ? [WundergrowType.caption, { color: Wundergrow.darkGray }] : [Typography.homeCaption, { color: theme.forest }]}>{pageCaption}</Text>}
            <Text accessibilityRole="header" style={[variant === 'community' ? Typography.heading5 : variant === 'staff' ? WundergrowType.h3 : Typography.homeTitle, { color: variant === 'staff' ? Wundergrow.forest : theme.forest }]}>
              {pageTitle}
            </Text>
          </View>
          {notifications && <NotificationsButton notifications={notifications} />}
        </View>
      ) : (
        <View style={styles.identity}>
          <View style={styles.grow}>
            <Text style={[variant === 'reviewer' ? ReviewerTypography.caption : Typography.homeCaption, { color: variant === 'reviewer' ? theme.reviewerMuted : theme.gray2 }]}>Welcome back,</Text>
            <Text style={[variant === 'reviewer' ? ReviewerTypography.pageTitle : Typography.homeTitle, { color: variant === 'reviewer' ? theme.reviewerForest : theme.forest }]}>{name}</Text>
          </View>
          {notifications && <NotificationsButton notifications={notifications} />}
          {variant === 'reviewer' && account && <ReviewerAccountButton account={account} />}
        </View>
      )}
    </View>
  );
}

function ReviewerAccountButton({ account }: { account: AccountControl }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Open reviewer profile"
      accessibilityState={{ selected: account.selected }} onPress={account.onPress}
      style={({ pressed }) => [styles.accountButton, {
        backgroundColor: account.selected ? theme.reviewerAccent : theme.white,
        borderColor: theme.reviewerBorder,
        opacity: pressed ? 0.8 : 1,
      }]}>
      <NavProfileIcon color={theme.reviewerForest} />
    </Pressable>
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
          variant === 'staff' && styles.staffNav,
          variant === 'reviewer' && styles.reviewerNav,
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
              style={({ pressed }) => [styles.navItem, variant === 'staff' && styles.staffNavItem, { opacity: pressed ? 0.8 : 1, minHeight: MobileLayout.minTouchTarget, borderRadius: radius.control, backgroundColor: variant === 'reviewer' ? 'transparent' : variant === 'staff' ? Wundergrow.white : item.selected ? theme.forest : theme.white }]}
            >
              {variant === 'reviewer' && item.selected && <ReviewerSelectedGlow />}
              {/* The radial fills the selected tab, as in the guide's admin nav. */}
              {variant === 'staff' && item.selected && <LimeGlow style={styles.staffGlow} />}
              {/* TODO(design): §3.1's disabled look is a gray-5 fill and grey label; a grey
                  fill would read as selected in the nav, so disabled items dim instead. */}
              <View style={[styles.iconBox, disabled && styles.navDisabledIcon]}>{item.icon}</View>
              <Text
                style={variant === 'staff' ? [WundergrowType.small, { color: item.selected ? Wundergrow.forest : Wundergrow.darkGray }] : [
                  Typography.homeCaption,
                  variant === 'reviewer' ? ReviewerTypography.caption : undefined,
                  { color: variant === 'reviewer' ? theme.reviewerMuted : item.selected ? theme.white : disabled ? theme.gray3 : theme.gray2 },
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

function ReviewerSelectedGlow() {
  const theme = useTheme();
  const gradientId = `reviewerNavGlow${useId().replace(/:/g, '')}`;
  return (
    <View pointerEvents="none" style={styles.selectedGlow}>
      <Svg width="100%" height="100%" viewBox="0 0 160 64" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id={gradientId} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={theme.reviewerAccent} stopOpacity="1" />
            <Stop offset="0.55" stopColor={theme.reviewerAccent} stopOpacity="0.82" />
            <Stop offset="1" stopColor={theme.reviewerAccent} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="160" height="64" fill={`url(#${gradientId})`} />
      </Svg>
    </View>
  );
}

export function HomeCard({ variant, style, children }: { variant: HomeVariant; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: variant === 'staff' ? Wundergrow.white : theme.white, borderColor: variant === 'reviewer' ? theme.reviewerBorder : variant === 'staff' ? Wundergrow.mist : theme.borderSubtle, borderRadius: radiusFor(variant).card }, style]}>
      {children}
    </View>
  );
}

export function HomeSectionTitle({ children, variant }: { children: string; variant?: HomeVariant }) {
  const theme = useTheme();
  return (
    <Text accessibilityRole="header" style={variant === 'staff' ? [WundergrowType.subheading, { color: Wundergrow.forest }] : [Typography.homeTitle, { color: theme.forest }]}>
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
  const reviewerFill = tone === 'danger' ? theme.danger : tone === 'warning' ? theme.warning : theme.reviewerAccent;
  const background = disabled ? (variant === 'reviewer' ? theme.reviewerDisabled : theme.gray5) : variant === 'reviewer' ? reviewerFill : fills[tone];
  const color = disabled ? (variant === 'reviewer' ? theme.reviewerForest : theme.gray3) : variant === 'reviewer' ? theme.reviewerForest : tone === 'primary' || tone === 'danger' ? theme.white : theme.forest;
  // The guide's buttons: Leaf fill, or white with a Mist outline and Leaf label; disabled is light mist.
  const staff = {
    primary: { backgroundColor: Wundergrow.leaf, borderColor: Wundergrow.leaf, color: Wundergrow.white },
    primaryDarkLabel: { backgroundColor: Wundergrow.lime, borderColor: Wundergrow.lime, color: Wundergrow.forest },
    secondary: { backgroundColor: Wundergrow.white, borderColor: Wundergrow.mist, color: Wundergrow.leaf },
    danger: { backgroundColor: Wundergrow.error, borderColor: Wundergrow.error, color: Wundergrow.white },
    warning: { backgroundColor: Wundergrow.warning, borderColor: Wundergrow.warning, color: Wundergrow.forest },
  }[tone];
  if (variant === 'staff') {
    const look = disabled ? { backgroundColor: Wundergrow.lightMist, borderColor: Wundergrow.lightMist, color: Wundergrow.lightGray } : staff;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [styles.action, styles.staffAction, { backgroundColor: look.backgroundColor, borderColor: look.borderColor, opacity: pressed && !disabled ? 0.8 : 1 }, style]}
      >
        <Text style={[WundergrowType.subheading, styles.centered, { color: look.color }]}>{label}</Text>
      </Pressable>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.action, variant === 'reviewer' && { minHeight: ReviewerLayout.buttonHeight }, { backgroundColor: background, borderRadius: radiusFor(variant).control, opacity: pressed && !disabled ? 0.8 : 1 }, style]}
    >
      <Text style={[variant === 'reviewer' ? ReviewerTypography.button : Typography.homeButton, styles.centered, { color }]}>{label}</Text>
    </Pressable>
  );
}

/** A green text link; without `onPress` it isn't interactive yet. */
export function HomeTextLink({ label, onPress, variant }: { label: string; onPress?: () => void; variant?: HomeVariant }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      style={styles.link}
    >
      <Text style={variant === 'staff' ? [WundergrowType.small, { color: Wundergrow.leaf }] : [Typography.homeSmall, { color: theme.primary }]}>{label}</Text>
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
export function HomeMutedText({ children, variant }: { children: string; variant?: HomeVariant }) {
  const theme = useTheme();
  return <Text style={variant === 'staff' ? [WundergrowType.caption, { color: Wundergrow.darkGray }] : [Typography.homeSmall, { color: theme.gray3 }]}>{children}</Text>;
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
          <HomeMutedText variant={variant}>Loading…</HomeMutedText>
        </HomeCard>
      );
    case 'error':
      return <ErrorBanner message={state.message} />;
    case 'unavailable':
      return (
        <HomeCard variant={variant}>
          <HomeMutedText variant={variant}>{unavailableMessage}</HomeMutedText>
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

const styles = StyleSheet.create({
  reviewerContent: { padding: ReviewerLayout.pagePadding, gap: ReviewerLayout.sectionGap },
  reviewerSection: { paddingHorizontal: ReviewerLayout.pagePadding, gap: ReviewerLayout.sectionGap },
  reviewerSectionFirst: { paddingTop: ReviewerLayout.pagePadding },
  reviewerHeader: { minHeight: ReviewerLayout.headerHeight, height: ReviewerLayout.headerHeight, paddingHorizontal: ReviewerLayout.pagePadding, paddingTop: 14, paddingBottom: 12, gap: 0 },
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
  accountButton: { width: 44, height: 44, borderRadius: 22, borderWidth: Sizes.hairline, alignItems: 'center', justifyContent: 'center' },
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
  staffContent: { paddingHorizontal: WundergrowLayout.pagePaddingX, gap: WundergrowLayout.pageGap },
  // The guide's admin nav: a white pill with a soft forest shadow.
  staffNav: { height: undefined, paddingHorizontal: WundergrowLayout.navPaddingX, paddingVertical: WundergrowLayout.navPaddingX, gap: WundergrowLayout.navGap, shadowColor: Wundergrow.navShadow },
  staffNavItem: { overflow: 'hidden', paddingVertical: 10, gap: WundergrowLayout.navGap },
  staffGlow: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  staffAction: { minHeight: WundergrowLayout.largeControlHeight, borderRadius: WundergrowLayout.controlRadius, borderWidth: Sizes.hairline },
  reviewerNav: { minHeight: ReviewerLayout.bottomNavHeight, padding: 5, marginBottom: 16 },
  navItem: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: HomeLayout.textGap },
  selectedGlow: { position: 'absolute', width: 160, height: 64 },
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
});
