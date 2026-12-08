// Shared presentation for the community member screens (Figma "new main
// community screens"): the page shell and bottom bar, Back, cards, date cards,
// the lime glow, buttons, message cards, and the header's bell and profile
// icons. Nothing here loads data.

import { forwardRef, useId, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import {
  BellIcon,
  CommunityBackIcon,
  CommunityChevronRightIcon,
  NavFarmsIcon,
  NavHomeOutlineIcon,
  NavProfileIcon,
  NavVolunteerIcon,
  NavWalletIcon,
} from '@/components/icons';
import type { HomeNavItem, NotificationControl } from '@/components/role-home-ui';
import { CommunityColors, CommunityLayout, CommunityType } from '@/constants/community-theme';
import { Colors, MobileLayout } from '@/constants/theme';
import { monthAndDay } from '@/utils/volunteer';

export type CommunityTab = 'Home' | 'Farms' | 'Volunteer' | 'Wallet';

export interface CommunityNavHandlers {
  onHome?: () => void;
  onFarms?: () => void;
  onVolunteer?: () => void;
  onWallet?: () => void;
}

/**
 * The bottom bar's four destinations; none is selected on Profile. A selected tab may still act, to return
 * from a detail page to its tab; one without a handler is disabled.
 */
export function communityNav(selected: CommunityTab | null, { onHome, onFarms, onVolunteer, onWallet }: CommunityNavHandlers): HomeNavItem[] {
  return [
    { label: 'Home', icon: <NavHomeOutlineIcon />, selected: selected === 'Home', onPress: onHome },
    { label: 'Farms', icon: <NavFarmsIcon />, selected: selected === 'Farms', onPress: onFarms },
    { label: 'Volunteer', icon: <NavVolunteerIcon />, selected: selected === 'Volunteer', onPress: onVolunteer },
    { label: 'Wallet', icon: <NavWalletIcon />, selected: selected === 'Wallet', onPress: onWallet },
  ];
}

/**
 * Figma "lime radial": lime to 51%, fading out at the edge. It fades to
 * transparent rather than to a color, so it sits on the canvas or a white card.
 */
export function LimeGlow({ style }: { style: StyleProp<ViewStyle> }) {
  // On web every copy shares the page, so each needs its own gradient id.
  const id = `limeGlow${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.glow, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0.514" stopColor={CommunityColors.lime} stopOpacity={1} />
            <Stop offset="1" stopColor={CommunityColors.lime} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx="50%" cy="50%" rx="50%" ry="50%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/**
 * The page: an optional Back, the title (with a caption over it, icons beside
 * it, or a line and more under it), the content, and the bottom bar. `detail` pages sit narrower
 * with more space between sections, as in the farm, opportunity, and farm
 * wallet frames.
 */
export function CommunityShell({
  caption,
  title,
  subtitle,
  subtitleAccessibilityLabel,
  belowTitle,
  headerRight,
  onBack,
  backAccessibilityLabel,
  nav,
  aboveNav,
  detail = false,
  keyboardShouldPersistTaps,
  children,
}: {
  /** "Your account" over the Profile title. */
  caption?: string;
  title?: string;
  /** "Asheville, NC" under a farm's name. */
  subtitle?: string;
  /** How the subtitle is read, such as the state's full name. */
  subtitleAccessibilityLabel?: string;
  /** What sits close under the title, like a farm's Volunteers needed pill and medals. */
  belowTitle?: ReactNode;
  /** The header icons, beside the title. */
  headerRight?: ReactNode;
  onBack?: () => void;
  backAccessibilityLabel?: string;
  nav: HomeNavItem[];
  /** A control floating above the bottom bar, like the Farms Map button. */
  aboveNav?: ReactNode;
  detail?: boolean;
  keyboardShouldPersistTaps?: 'never' | 'always' | 'handled';
  children: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView keyboardShouldPersistTaps={keyboardShouldPersistTaps} contentContainerStyle={styles.scroll}>
        <View style={[styles.column, detail ? styles.detailPage : styles.tabPage]}>
          {onBack && <BackLink accessibilityLabel={backAccessibilityLabel} onPress={onBack} style={detail && styles.detailBack} />}
          {(title || headerRight) && (
            <View style={styles.titleBlock}>
              <View style={styles.titleRow}>
                <View style={styles.titleText}>
                  {caption && <Text style={[CommunityType.caption, styles.forest]}>{caption}</Text>}
                  {title && <Text accessibilityRole="header" style={[CommunityType.title, styles.forest]}>{title}</Text>}
                  {subtitle && <Text accessibilityLabel={subtitleAccessibilityLabel} style={[CommunityType.subheading, { color: CommunityColors.darkGray }]}>{subtitle}</Text>}
                </View>
                {headerRight}
              </View>
              {belowTitle}
            </View>
          )}
          {children}
        </View>
      </ScrollView>
      {aboveNav && <View style={[styles.column, styles.aboveNav]}>{aboveNav}</View>}
      {nav.length > 0 && <CommunityNav items={nav} />}
    </SafeAreaView>
  );
}

function CommunityNav({ items }: { items: HomeNavItem[] }) {
  return (
    <View style={styles.navArea}>
      <View accessibilityRole="tablist" accessibilityLabel="Main navigation" style={styles.nav}>
        {items.map((item) => {
          const disabled = !item.selected && !item.onPress;
          return (
            <Pressable
              key={item.label}
              accessibilityRole="tab"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: !!item.selected, disabled }}
              disabled={disabled}
              onPress={item.onPress}
              style={({ pressed }) => [styles.navItem, pressed && styles.pressed]}
            >
              {item.selected && <LimeGlow style={StyleSheet.absoluteFill} />}
              <View style={[styles.navIcon, disabled && styles.disabledIcon]}>{item.icon}</View>
              <Text style={[CommunityType.nav, { color: item.selected ? CommunityColors.forest : CommunityColors.darkGray }]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** "‹ Back" (Figma backButton). */
export function BackLink({ accessibilityLabel, onPress, style }: { accessibilityLabel?: string; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? 'Back'}
      onPress={onPress}
      style={({ pressed }) => [styles.back, pressed && styles.pressed, style]}
    >
      <View style={styles.backIcon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <CommunityBackIcon />
      </View>
      <Text style={[CommunityType.body, styles.forest]}>Back</Text>
    </Pressable>
  );
}

/** The white card with a Mist border; `muted` is Light Mist (waiting or full), `highlight` a Lime border. */
export function CommunityCard({ children, muted = false, highlight = false, style }: {
  children: ReactNode;
  muted?: boolean;
  highlight?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, muted && styles.muted, highlight && styles.highlight, style]}>{children}</View>;
}

/**
 * A volunteering card (Figma "Volunteering Card"): the month and day, a
 * chevron, the title, and lines under it. `status` is the last line, in Dark
 * Gray. The soonest one is `highlight`ed with the glow and a Lime border.
 * `compact` is the home's square card, two to a row.
 */
export function DateCard({
  date,
  title,
  lines = [],
  status,
  muted = false,
  highlight = false,
  compact = false,
  onPress,
  accessibilityLabel,
}: {
  /** The farm's calendar day, YYYY-MM-DD. */
  date: string;
  title: string;
  lines?: string[];
  status?: string;
  muted?: boolean;
  highlight?: boolean;
  compact?: boolean;
  onPress?: () => void;
  accessibilityLabel: string;
}) {
  const { month, day } = monthAndDay(date);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.card, styles.dateCard, compact && styles.compact, muted && styles.muted, highlight && styles.highlight, pressed && styles.pressed]}
    >
      <View style={styles.dateRow}>
        <View style={styles.date}>
          {highlight && <LimeGlow style={styles.dateGlow} />}
          <Text style={[CommunityType.subheading, styles.forest]}>{month}</Text>
          <Text style={[CommunityType.day, styles.forest]}>{day}</Text>
        </View>
        {onPress && <View style={styles.chevron}><CommunityChevronRightIcon color={muted ? CommunityColors.darkGray : undefined} /></View>}
      </View>
      <View style={styles.details}>
        <Text numberOfLines={compact ? 1 : undefined} style={[CommunityType.body, styles.forest]}>{title}</Text>
        {lines.map((line) => (
          <Text key={line} numberOfLines={compact ? 1 : undefined} style={[CommunityType.caption, styles.forest]}>{line}</Text>
        ))}
        {status && <Text style={[CommunityType.caption, { color: CommunityColors.darkGray }]}>{status}</Text>}
      </View>
    </Pressable>
  );
}

/** Lays compact date cards out two to a row. */
export function DateCardGrid({ children }: { children: ReactNode[] }) {
  const rows: ReactNode[][] = [];
  children.forEach((child, index) => {
    if (index % 2 === 0) rows.push([child]);
    else rows[rows.length - 1].push(child);
  });
  return (
    <View style={styles.list}>
      {rows.map((row, index) => (
        <View key={index} style={styles.gridRow}>
          {row.map((child, column) => <View key={column} style={styles.gridCell}>{child}</View>)}
          {row.length === 1 && <View style={styles.gridCell} />}
        </View>
      ))}
    </View>
  );
}

/**
 * A glowing number and its label, read as one: the home's total ("40 tokens in
 * wallet") or a wallet card's balance ("11 tokens").
 */
export function GlowNumber({ value, label, size }: { value: string; label: string; size: 'total' | 'balance' }) {
  const total = size === 'total';
  return (
    <View accessible accessibilityLabel={`${value} ${label}`} style={total ? styles.total : styles.balance}>
      {total && <LimeGlow style={styles.totalGlow} />}
      <View style={styles.balanceNumber}>
        {!total && <LimeGlow style={styles.balanceGlow} />}
        <Text style={[total ? CommunityType.total : CommunityType.balance, styles.forest]}>{value}</Text>
      </View>
      <Text style={[total ? CommunityType.totalLabel : CommunityType.body, styles.forest]}>{label}</Text>
    </View>
  );
}

export type CommunityButtonTone = 'lime' | 'leaf' | 'outline' | 'danger';

const buttonTones = {
  lime: { fill: CommunityColors.lime, border: CommunityColors.mist, text: CommunityColors.forest },
  leaf: { fill: CommunityColors.leaf, border: CommunityColors.leaf, text: CommunityColors.white },
  outline: { fill: CommunityColors.white, border: CommunityColors.mist, text: CommunityColors.forest },
  // Forest on danger is 4.74:1; white would fail 4.5:1.
  danger: { fill: CommunityColors.danger, border: CommunityColors.danger, text: CommunityColors.forest },
} as const;

/**
 * Lime (Forest text, Mist border), Leaf (white text), Outline, or Danger.
 * `large` fills the width, as Sign up does; `small` is the message cards'
 * Retry and the sheets' confirm buttons, with its touch area grown to 48.
 * Without `onPress` it's disabled: Light Mist, grey text. The ref lets a sheet
 * return focus to the button that opened it.
 */
export const CommunityButton = forwardRef<View, {
  label: string;
  onPress?: () => void;
  tone?: CommunityButtonTone;
  size?: 'large' | 'small';
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}>(function CommunityButton({ label, onPress, tone = 'lime', size = 'large', accessibilityLabel, style }, ref) {
  const disabled = !onPress;
  const small = size === 'small';
  const colors = buttonTones[tone];
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={small ? smallButtonSlop : undefined}
      style={({ pressed }) => [
        small ? styles.smallButton : styles.largeButton,
        disabled ? styles.disabledButton : { backgroundColor: colors.fill, borderColor: colors.border },
        pressed && styles.pressed,
        style,
      ]}
    >
      <Text style={[small ? CommunityType.caption : CommunityType.subheading, styles.centered, { color: disabled ? CommunityColors.darkGray : colors.text }]}>
        {label}
      </Text>
    </Pressable>
  );
});

/** A white chip with a Mist border, like Accessibility's "Wheelchair accessible". */
export function CommunityChip({ label, icon, accessibilityLabel }: { label: string; icon?: ReactNode; accessibilityLabel?: string }) {
  return (
    <View accessible={!!accessibilityLabel} accessibilityLabel={accessibilityLabel} style={styles.chip}>
      {icon && <View style={styles.chipIcon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{icon}</View>}
      <Text style={[CommunityType.caption, styles.forest]}>{label}</Text>
    </View>
  );
}

const smallButtonSlop = { top: 6, bottom: 6, left: 0, right: 0 };

/** The white message card for empty and error states: a title, a line, and an optional small button. */
export function CommunityMessageCard({ title, message, action, alert = false }: {
  title: string;
  message?: string;
  action?: { label: string; onPress: () => void; tone?: CommunityButtonTone };
  /** Announces an error. */
  alert?: boolean;
}) {
  return (
    <View style={styles.message}>
      {/* An error is announced as one alert; its button stays a separate control. */}
      <View accessible={alert} accessibilityRole={alert ? 'alert' : undefined} accessibilityLiveRegion={alert ? 'polite' : undefined} style={styles.messageText}>
        <Text accessibilityRole="header" style={[CommunityType.heading, styles.forest, styles.centered]}>{title}</Text>
        {message && <Text style={[CommunityType.body, styles.centered, { color: CommunityColors.darkGray }]}>{message}</Text>}
      </View>
      {action && <CommunityButton size="small" tone={action.tone ?? 'lime'} label={action.label} onPress={action.onPress} />}
    </View>
  );
}

/**
 * The white card over the page that confirms an action (Figma
 * community-volunteer-signup-sheet): it sits above where the bottom bar is.
 * The backdrop closes it, as do Android back and Escape on web (ui-spec §5);
 * the Modal keeps focus inside. Children render only while there's content.
 */
export function CommunitySheet({ visible, closeLabel, onClose, testID, children }: {
  visible: boolean;
  /** The backdrop's label, like "Close confirm sign-up". */
  closeLabel: string;
  onClose: () => void;
  testID?: string;
  children?: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetOverlay}>
        <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={[StyleSheet.absoluteFill, styles.sheetBackdrop]} />
        {children && (
          <View testID={testID} accessibilityViewIsModal style={styles.sheet}>
            {children}
          </View>
        )}
      </View>
    </Modal>
  );
}

/** A sheet's canvas-colored summary box. */
export function CommunitySheetSummary({ children }: { children: ReactNode }) {
  return <View style={styles.sheetSummary}>{children}</View>;
}

/** A sheet's centered Dark Gray text link, like "Cancel". */
export function CommunitySheetLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.sheetLink, pressed && styles.pressed]}>
      <Text style={[CommunityType.caption, styles.centered, { color: CommunityColors.darkGray }]}>{label}</Text>
    </Pressable>
  );
}

/** A section and its heading: H3 on detail pages, a subheading on the home. */
export function CommunitySection({ title, small = false, children, style }: {
  title: string;
  small?: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.section, style]}>
      <Text accessibilityRole="header" style={[small ? CommunityType.subheading : CommunityType.heading, styles.forest]}>{title}</Text>
      {children}
    </View>
  );
}

/** The Lime "Volunteers needed" pill. */
export function CommunityPill({ label }: { label: string }) {
  return (
    <View style={styles.pill}>
      <Text style={[CommunityType.body, styles.forest]}>{label}</Text>
    </View>
  );
}

/** A Leaf text link, like "See all Opportunities". */
export function CommunityTextLink({ label, onPress, align = 'left' }: { label: string; onPress: () => void; align?: 'left' | 'right' }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={({ pressed }) => [styles.link, align === 'right' && styles.linkRight, pressed && styles.pressed]}>
      <Text style={[CommunityType.body, { color: CommunityColors.leaf }]}>{label}</Text>
    </Pressable>
  );
}

/** One muted line, for a note or a short empty list. */
export function CommunityMutedText({ children }: { children: string }) {
  return <Text style={[CommunityType.body, { color: CommunityColors.darkGray }]}>{children}</Text>;
}

/** What's loading, as a muted line marked busy. TODO(design): the frames have no loading state. */
export function CommunityLoading({ label = 'Loading…' }: { label?: string }) {
  return (
    <View accessible accessibilityLabel={label} accessibilityState={{ busy: true }}>
      <CommunityMutedText>{label}</CommunityMutedText>
    </View>
  );
}

/**
 * The header's round icons (as on the Figma reviewer screens): the bell, with
 * its unread count, and the profile icon.
 */
export function CommunityHeaderActions({ notifications, onOpenProfile }: {
  notifications?: NotificationControl;
  onOpenProfile?: () => void;
}) {
  const count = Math.max(0, notifications?.unreadCount ?? 0);
  return (
    <View style={styles.headerActions}>
      {notifications && (
        <HeaderIconButton label={count > 0 ? `Notifications, ${count} unread` : 'Notifications'} onPress={notifications.onPress}>
          <BellIcon />
          {count > 0 && (
            <View style={styles.unread}>
              <Text style={styles.unreadText}>{count > 99 ? '99+' : count}</Text>
            </View>
          )}
        </HeaderIconButton>
      )}
      {onOpenProfile && (
        <HeaderIconButton label="Profile" onPress={onOpenProfile}>
          <NavProfileIcon color={CommunityColors.forest} />
        </HeaderIconButton>
      )}
    </View>
  );
}

function HeaderIconButton({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={2}
      style={({ pressed }) => [styles.headerIcon, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: CommunityColors.canvas },
  scroll: { flexGrow: 1, alignItems: 'center' },
  column: { width: '100%', maxWidth: MobileLayout.contentWidth },
  tabPage: {
    paddingHorizontal: CommunityLayout.pagePaddingX,
    paddingTop: CommunityLayout.pagePaddingTop,
    paddingBottom: CommunityLayout.pagePaddingBottom,
    gap: CommunityLayout.pageGap,
  },
  detailPage: {
    paddingHorizontal: CommunityLayout.detailPaddingX,
    paddingTop: CommunityLayout.pagePaddingTop,
    paddingBottom: CommunityLayout.pagePaddingBottom,
    gap: CommunityLayout.detailGap,
  },
  // Back sits 16 from the edge (with its own 7 padding), left of the content.
  detailBack: { marginLeft: 16 - CommunityLayout.detailPaddingX },
  titleBlock: { gap: CommunityLayout.sectionGap },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: CommunityLayout.listGap },
  titleText: { flex: 1, minWidth: 0, gap: CommunityLayout.listGap },
  forest: { color: CommunityColors.forest },
  centered: { textAlign: 'center' },
  pressed: { opacity: 0.8 },
  glow: { position: 'absolute' },
  aboveNav: { alignSelf: 'center', alignItems: 'flex-end', paddingHorizontal: CommunityLayout.pagePaddingX, paddingBottom: CommunityLayout.listGap },
  navArea: { alignItems: 'center', paddingHorizontal: CommunityLayout.navInset, paddingBottom: CommunityLayout.navInset },
  nav: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: CommunityLayout.navItemWidth * 4 + CommunityLayout.navGap * 3 + CommunityLayout.navPadding * 2,
    padding: CommunityLayout.navPadding,
    gap: CommunityLayout.navGap,
    borderRadius: 999,
    backgroundColor: CommunityColors.white,
    shadowColor: CommunityColors.navShadow,
    shadowOffset: { width: 0, height: CommunityLayout.navShadowOffsetY },
    shadowOpacity: 1,
    shadowRadius: CommunityLayout.navShadowRadius,
    elevation: CommunityLayout.navShadowOffsetY,
  },
  navItem: {
    flex: 1,
    minWidth: 0,
    minHeight: MobileLayout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    gap: CommunityLayout.textGap,
    paddingVertical: CommunityLayout.navItemPaddingY,
    paddingHorizontal: CommunityLayout.navItemPaddingX,
    borderRadius: 999,
    overflow: 'hidden',
  },
  navIcon: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  disabledIcon: { opacity: 0.4 },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: CommunityLayout.backGap,
    minHeight: MobileLayout.minTouchTarget,
    paddingHorizontal: CommunityLayout.backPaddingX,
  },
  backIcon: { width: 10, height: 18 },
  card: {
    backgroundColor: CommunityColors.white,
    borderWidth: 1,
    borderColor: CommunityColors.mist,
    borderRadius: CommunityLayout.cardRadius,
    padding: CommunityLayout.cardPadding,
    gap: CommunityLayout.cardGap,
  },
  muted: { backgroundColor: CommunityColors.lightMist },
  highlight: { borderColor: CommunityColors.lime },
  dateCard: { minHeight: CommunityLayout.dateCard, justifyContent: 'center', overflow: 'hidden' },
  compact: { flex: 1 },
  dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  date: { alignItems: 'center', justifyContent: 'center', gap: 2 },
  dateGlow: {
    width: CommunityLayout.dateGlow,
    height: CommunityLayout.dateGlow,
    top: '50%',
    left: '50%',
    marginTop: -CommunityLayout.dateGlow / 2,
    marginLeft: -CommunityLayout.dateGlow / 2,
  },
  chevron: { width: CommunityLayout.chevron, height: CommunityLayout.chevron },
  details: { gap: CommunityLayout.textGap },
  list: { gap: CommunityLayout.listGap },
  gridRow: { flexDirection: 'row', gap: CommunityLayout.listGap },
  gridCell: { flex: 1, minWidth: 0, flexDirection: 'row' },
  total: { alignItems: 'center', justifyContent: 'center', minHeight: CommunityLayout.totalGlowHeight },
  totalGlow: {
    width: CommunityLayout.totalGlowWidth,
    height: CommunityLayout.totalGlowHeight,
    top: '50%',
    left: '50%',
    marginTop: -CommunityLayout.totalGlowHeight / 2,
    marginLeft: -CommunityLayout.totalGlowWidth / 2,
  },
  balance: { alignItems: 'center', gap: CommunityLayout.textGap },
  balanceNumber: { alignItems: 'center', justifyContent: 'center' },
  balanceGlow: {
    width: CommunityLayout.balanceGlow,
    height: CommunityLayout.balanceGlow,
    top: '50%',
    left: '50%',
    marginTop: -CommunityLayout.balanceGlow / 2,
    marginLeft: -CommunityLayout.balanceGlow / 2,
  },
  largeButton: {
    width: '100%',
    minHeight: CommunityLayout.largeButtonHeight,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: CommunityLayout.cardPadding,
    borderRadius: 999,
    borderWidth: 1,
  },
  smallButton: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: CommunityLayout.smallButtonPaddingX,
    paddingVertical: CommunityLayout.smallButtonPaddingY,
    borderRadius: CommunityLayout.smallButtonRadius,
    borderWidth: 1,
  },
  disabledButton: { backgroundColor: CommunityColors.lightMist, borderColor: CommunityColors.mist },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: CommunityLayout.listGap,
    minHeight: 40,
    paddingHorizontal: 12,
    paddingVertical: CommunityLayout.listGap,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: CommunityColors.mist,
    backgroundColor: CommunityColors.white,
  },
  chipIcon: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  message: {
    alignItems: 'center',
    gap: CommunityLayout.sectionGap,
    padding: CommunityLayout.messagePadding,
    borderRadius: CommunityLayout.cardRadius,
    backgroundColor: CommunityColors.white,
  },
  messageText: { alignSelf: 'stretch', alignItems: 'center', gap: CommunityLayout.sectionGap },
  section: { gap: CommunityLayout.sectionGap },
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: CommunityLayout.pillPaddingX,
    paddingVertical: CommunityLayout.pillPaddingY,
    borderRadius: 999,
    backgroundColor: CommunityColors.lime,
  },
  link: { alignSelf: 'flex-start', minHeight: MobileLayout.minTouchTarget, justifyContent: 'center' },
  linkRight: { alignSelf: 'flex-end' },
  // The sheet's card sits above where the bottom bar is, as in the frame.
  sheetOverlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', padding: CommunityLayout.detailPaddingX, paddingBottom: 110 },
  sheetBackdrop: { backgroundColor: Colors.light.backdrop },
  sheet: {
    width: '100%',
    maxWidth: MobileLayout.contentWidth,
    alignItems: 'stretch',
    padding: CommunityLayout.messagePadding,
    gap: CommunityLayout.sectionGap,
    borderRadius: CommunityLayout.cardRadius,
    backgroundColor: CommunityColors.white,
  },
  sheetSummary: {
    padding: CommunityLayout.cardPadding,
    gap: CommunityLayout.listGap,
    borderRadius: CommunityLayout.cardRadius,
    backgroundColor: CommunityColors.canvas,
  },
  sheetLink: { minHeight: MobileLayout.minTouchTarget, justifyContent: 'center' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: CommunityLayout.listGap },
  headerIcon: {
    width: CommunityLayout.headerIcon,
    height: CommunityLayout.headerIcon,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: CommunityColors.forest,
    backgroundColor: CommunityColors.white,
  },
  unread: {
    position: 'absolute',
    top: -4,
    right: -6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CommunityColors.danger,
  },
  unreadText: { fontSize: 10, lineHeight: 12, fontWeight: '700', color: CommunityColors.white },
});
