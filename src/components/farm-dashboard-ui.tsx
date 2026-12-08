import { useId, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type KeyboardTypeOptions, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { FarmSetupHeader } from '@/components/farm-setup-header';
import { MobileLayout, Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
import { PracticeIcon, type PracticeIconName } from '@/components/practice-icon';
import { WgBackIcon } from '@/components/wundergrow-icons';

/**
 * The farm screens' page (revamped Figma farm screens): Back and an H2 title
 * over the content, on the canvas, with the bottom bar below.
 */
export function FarmPage({ title, children, onBack, footer, navigation, header, fixedFooter = false }: { title?: string; children: ReactNode; onBack?: () => void; footer?: ReactNode; navigation?: ReactNode; header?: ReactNode; fixedFooter?: boolean }) {
  const router = useRouter();
  return <SafeAreaView style={ui.screen}>
    <KeyboardAvoidingView style={ui.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={ui.scroll}>
        <View style={ui.page}>
        {header ?? (!title && <FarmSetupHeader />)}
        {!header && title && <>
          <BackLink accessibilityLabel="Back to dashboard" onPress={() => {
            if (onBack) { onBack(); return; }
            if (router.canGoBack()) router.back();
            else router.replace('/home');
          }} />
          <Text accessibilityRole="header" style={ui.title}>{title}</Text>
        </>}
        {children}
        {footer && !fixedFooter && <View style={ui.pageFooter}>{footer}</View>}
        </View>
      </ScrollView>
      {footer && fixedFooter && <View style={[ui.pageFooter, ui.fixedFooter]}>{footer}</View>}
      {navigation}
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

/** Figma "backButton": a chevron and "Back". */
export function BackLink({ onPress, accessibilityLabel = 'Back', label = 'Back', disabled = false }: { onPress: () => void; accessibilityLabel?: string; label?: string; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} hitSlop={8} style={ui.backButton}>
    <WgBackIcon />
    <Text style={ui.backLabel}>{label}</Text>
  </Pressable>;
}

export type FarmButtonTone = 'lime' | 'leaf' | 'danger' | 'outline' | 'link';

/**
 * Buttons from the style guide: Lime (the main action), Leaf (Complete),
 * Error (Remove, Confirm incomplete), an outline (Edit), and a Leaf text link
 * (Cancel, Incomplete). `compact` hugs its label and centers it, as on the
 * dashboard. A label starting with "＋ " shows the guide's plus.
 */
export function FarmButton({ label, onPress, disabled = false, accessibilityLabel, accent = false, secondary = false, tone, compact = false, style }: {
  label: string; onPress?: () => void; disabled?: boolean; accessibilityLabel?: string;
  /** The Lime button; now the default, kept for callers. */
  accent?: boolean;
  /** A Leaf text link. */
  secondary?: boolean;
  tone?: FarmButtonTone; compact?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const kind: FarmButtonTone = tone ?? (secondary ? 'link' : 'lime');
  void accent;
  const plus = label.startsWith('＋ ');
  const text = label.replace(/^＋ /, '');
  const link = kind === 'link';
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [link ? ui.linkButton : ui.primaryButton, compact && ui.compactButton, !link && toneStyles[kind], disabled && !link && ui.disabledButton, pressed && { opacity: 0.8 }, style]}>
    {plus && <Text accessible={false} importantForAccessibility="no" style={[ui.buttonPlus, disabled && ui.disabledText]}>+</Text>}
    <Text style={[link ? ui.link : ui.buttonText, kind === 'leaf' && { color: Wundergrow.white }, disabled && ui.disabledText]}>{text}</Text>
  </Pressable>;
}

const toneStyles = StyleSheet.create({
  lime: { backgroundColor: Wundergrow.lime, borderColor: Wundergrow.mist },
  leaf: { backgroundColor: Wundergrow.leaf, borderColor: Wundergrow.leaf },
  danger: { backgroundColor: Wundergrow.error, borderColor: Wundergrow.forest },
  outline: { backgroundColor: Wundergrow.white, borderColor: Wundergrow.darkGray },
  link: {},
});

/** `large` sets the title in Subheading, as the form frames do; `aside` sits at the title's end. */
export function Card({ title, icon, children, style, large = false, aside }: { title?: string; icon?: PracticeIconName; children: ReactNode; style?: StyleProp<ViewStyle>; large?: boolean; aside?: ReactNode }) {
  return <View style={[ui.card, style]}>{title && <View style={ui.cardHeading}>{icon && <View style={ui.iconTile}><PracticeIcon name={icon} size={20} color={Wundergrow.forest} /></View>}<Text accessibilityRole="header" style={[large ? ui.subheading : ui.cardTitle, ui.grow]}>{title}</Text>{aside}</View>}{children}</View>;
}
export function Field({ label, value, onChangeText, placeholder = '', multiline = false, numeric = false, keyboardType, maxLength, editable = true, error }: {
  label: string; value: string; onChangeText: (value: string) => void; placeholder?: string; multiline?: boolean; numeric?: boolean;
  keyboardType?: KeyboardTypeOptions; maxLength?: number; editable?: boolean; error?: string;
}) {
  const id = useId();
  return <View style={ui.field}><Text nativeID={id} style={ui.label}>{label}</Text><TextInput accessibilityLabelledBy={id} aria-invalid={!!error} accessibilityHint={error} accessibilityState={{ disabled: !editable }} accessibilityLabel={label} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={Wundergrow.darkGray} multiline={multiline} keyboardType={keyboardType ?? (numeric ? 'number-pad' : 'default')} maxLength={maxLength} editable={editable} autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'} autoCorrect={keyboardType !== 'email-address'} style={[ui.input, multiline && ui.multiline, !!error && ui.inputError]} />{!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}</View>;
}
export function Unavailable({ evidence = false }: { evidence?: boolean }) {
  return <><Text style={ui.muted}>{evidence ? 'Uploads and review submission are not available yet. Answers stay on this page only and are cleared when you leave.' : 'Publishing and saved drafts are not available yet. This preview is not saved and is cleared when you leave.'}</Text><FarmButton label={evidence ? 'Submit for review' : 'Post opportunity'} disabled /></>;
}
export const ui = StyleSheet.create({
  fixedFooter: { backgroundColor: Wundergrow.canvas, paddingHorizontal: WundergrowLayout.pagePaddingX },
  pageFooter: { width: '100%', maxWidth: MobileLayout.contentWidth + WundergrowLayout.pagePaddingX * 2, alignSelf: 'center', paddingVertical: 16, gap: 8 },
  pageHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconTile: { width: 40, height: 40, borderRadius: WundergrowLayout.controlRadius, backgroundColor: Wundergrow.canvas, alignItems: 'center', justifyContent: 'center' },
  primaryButton: { width: '100%', minHeight: MobileLayout.minTouchTarget, borderRadius: WundergrowLayout.controlRadius, borderWidth: 1, borderColor: Wundergrow.mist, backgroundColor: Wundergrow.lime, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', gap: 12, alignItems: 'center', justifyContent: 'center' },
  compactButton: { width: 'auto', alignSelf: 'center', paddingVertical: 8 },
  linkButton: { minHeight: MobileLayout.minTouchTarget, justifyContent: 'center', alignItems: 'center', alignSelf: 'center', paddingHorizontal: 8 },
  disabledButton: { backgroundColor: Wundergrow.lightMist, borderColor: Wundergrow.mist },
  // As the frames draw it; light gray on light mist is 2.56:1 (reported).
  disabledText: { color: Wundergrow.lightGray },
  buttonText: { ...WundergrowType.body, color: Wundergrow.forest, textAlign: 'center', flexShrink: 1 },
  buttonPlus: { ...WundergrowType.subheading, color: Wundergrow.forest },

  screen: { flex: 1, backgroundColor: Wundergrow.canvas },
  scroll: { flexGrow: 1, alignItems: 'center', paddingHorizontal: WundergrowLayout.pagePaddingX, paddingTop: WundergrowLayout.pagePaddingTop, paddingBottom: 16 },
  page: { gap: WundergrowLayout.pageGap, width: '100%', maxWidth: MobileLayout.contentWidth, paddingBottom: 16 },
  // Figma "Farm navigation": a white pill with a soft shadow; the selected tab has the lime radial.
  navigation: { width: '92%', maxWidth: MobileLayout.contentWidth, alignSelf: 'center', flexDirection: 'row', gap: WundergrowLayout.navGap, paddingHorizontal: WundergrowLayout.navPaddingX, paddingVertical: WundergrowLayout.navPaddingY, marginBottom: 16, borderRadius: WundergrowLayout.controlRadius, backgroundColor: Wundergrow.white, shadowColor: Wundergrow.forest, shadowOpacity: 0.1, shadowRadius: WundergrowLayout.navShadowRadius, shadowOffset: { width: 0, height: WundergrowLayout.navShadowOffsetY }, elevation: 4 },
  activeTab: {},
  activeTabLabel: { color: Wundergrow.forest },
  tab: { flex: 1, minWidth: 0, minHeight: MobileLayout.minTouchTarget, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, paddingVertical: 10, gap: 4, borderRadius: WundergrowLayout.controlRadius, overflow: 'hidden' },
  tabLabel: { ...WundergrowType.small, color: Wundergrow.darkGray },
  categories: { gap: 4 },
  category: { alignItems: 'center', width: 99, gap: 4 },
  categoryIcon: { width: WundergrowLayout.medal, height: WundergrowLayout.medal, alignItems: 'center', justifyContent: 'center' },
  categoryLabel: { ...WundergrowType.caption, color: Wundergrow.forest, textAlign: 'center' },
  brandTitle: { flex: 1, flexShrink: 1, minWidth: 0 },
  header: { flexDirection: 'row', gap: 14, alignItems: 'center', paddingBottom: 18 },
  grow: { flex: 1, minWidth: 0 },
  backButton: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MobileLayout.minTouchTarget, paddingHorizontal: 7 },
  backLabel: { ...WundergrowType.body, color: Wundergrow.forest },
  back: { ...WundergrowType.body, color: Wundergrow.forest },
  title: { ...WundergrowType.h2, color: Wundergrow.forest },
  heading: { ...WundergrowType.h3, color: Wundergrow.forest },
  subheading: { ...WundergrowType.subheading, color: Wundergrow.forest },
  muted: { ...WundergrowType.caption, color: Wundergrow.darkGray },
  body: { ...WundergrowType.body, color: Wundergrow.forest },
  card: { borderWidth: 1, borderColor: Wundergrow.mist, borderRadius: WundergrowLayout.cardRadius, backgroundColor: Wundergrow.white, padding: WundergrowLayout.cardPadding, gap: WundergrowLayout.cardGap },
  cardTitle: { flexShrink: 1, ...WundergrowType.body, color: Wundergrow.forest },
  field: { gap: WundergrowLayout.fieldGap, width: '100%', minWidth: 0 }, label: { ...WundergrowType.body, color: Wundergrow.forest },
  input: { backgroundColor: Wundergrow.white, borderWidth: 1, borderColor: Wundergrow.mist, borderRadius: WundergrowLayout.controlRadius, paddingHorizontal: 12, paddingVertical: 12, minHeight: WundergrowLayout.inputHeight, ...WundergrowType.body, color: Wundergrow.forest },
  multiline: { borderRadius: WundergrowLayout.cardRadius, minHeight: 100, textAlignVertical: 'top' },
  inputError: { borderColor: Wundergrow.error },
  error: { ...WundergrowType.small, color: Wundergrow.error },
  row: { flexDirection: 'row', gap: 12, flexWrap: 'wrap', alignItems: 'center' },
  chip: { backgroundColor: Wundergrow.white, borderWidth: 1, borderColor: Wundergrow.mist, borderRadius: WundergrowLayout.controlRadius, paddingHorizontal: 8, paddingVertical: 3 },
  chipText: { ...WundergrowType.chip, color: Wundergrow.forest },
  green: { ...WundergrowType.small, color: Wundergrow.leaf },
  link: { ...WundergrowType.body, color: Wundergrow.leaf, textAlign: 'center' },
});
