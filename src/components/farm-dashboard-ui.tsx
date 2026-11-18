import { useId, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { SproutIcon } from '@/components/icons';
import { Colors, Fonts, MobileLayout } from '@/constants/theme';
import { PracticeIcon, type PracticeIconName } from '@/components/practice-icon';

export function FarmPage({ title, children, onBack, footer, navigation, header }: { title?: string; children: ReactNode; onBack?: () => void; footer?: ReactNode; navigation?: ReactNode; header?: ReactNode }) {
  const router = useRouter();
  return <SafeAreaView style={ui.screen}>
    <KeyboardAvoidingView style={ui.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={ui.scroll}>
        <View style={ui.page}>
        {header ?? <FarmBrand />}
        {!header && title && <View style={ui.pageHeading}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to dashboard" onPress={() => {
            if (onBack) { onBack(); return; }
            if (router.canGoBack()) router.back();
            else router.replace('/home');
          }} style={ui.backButton}><Text style={ui.back}>‹</Text></Pressable>
          <Text accessibilityRole="header" style={[ui.title, ui.grow]}>{title}</Text>
        </View>}
        {children}
        {footer && <View style={ui.pageFooter}>{footer}</View>}
        </View>
      </ScrollView>
      {navigation}
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
export function FarmBrand() {
  return <View style={ui.brand}><View style={ui.logo}><SproutIcon /></View><Text accessibilityRole="header" style={ui.brandText}>Green Leaf</Text></View>;
}
export function FarmButton({ label, onPress, disabled = false, accessibilityLabel, accent = false, secondary = false }: {
  label: string; onPress?: () => void; disabled?: boolean; accessibilityLabel?: string; accent?: boolean; secondary?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [ui.primaryButton, secondary && { backgroundColor: Colors.light.mist }, accent && { backgroundColor: Colors.light.accent }, disabled && ui.disabledButton, pressed && { opacity: 0.8 }]}>
    <Text style={[ui.buttonText, (accent || secondary) && { color: Colors.light.forest }, disabled && { color: Colors.light.gray3 }]}>{label.replace(/^＋ /, '')}</Text>
  </Pressable>;
}
export function Card({ title, icon, children }: { title?: string; icon?: PracticeIconName; children: ReactNode }) {
  return <View style={ui.card}>{title && <View style={ui.cardHeading}>{icon && <View style={ui.iconTile}><PracticeIcon name={icon} size={20} /></View>}<Text accessibilityRole="header" style={ui.cardTitle}>{title}</Text></View>}{children}</View>;
}
export function Field({ label, value, onChangeText, placeholder = '', multiline = false, numeric = false, keyboardType, maxLength, editable = true, error }: {
  label: string; value: string; onChangeText: (value: string) => void; placeholder?: string; multiline?: boolean; numeric?: boolean;
  keyboardType?: KeyboardTypeOptions; maxLength?: number; editable?: boolean; error?: string;
}) {
  const id = useId();
  return <View style={ui.field}><Text nativeID={id} style={ui.label}>{label}</Text><TextInput accessibilityLabelledBy={id} aria-invalid={!!error} accessibilityHint={error} accessibilityState={{ disabled: !editable }} accessibilityLabel={label} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={Colors.light.gray3} multiline={multiline} keyboardType={keyboardType ?? (numeric ? 'number-pad' : 'default')} maxLength={maxLength} editable={editable} autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'} autoCorrect={keyboardType !== 'email-address'} style={[ui.input, multiline && ui.multiline, !!error && ui.inputError]} />{!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}</View>;
}
export function Unavailable({ evidence = false }: { evidence?: boolean }) {
  return <><Text style={ui.muted}>{evidence ? 'Uploads and review submission are not available yet. Answers stay on this page only and are cleared when you leave.' : 'Publishing and saved drafts are not available yet. This preview is not saved and is cleared when you leave.'}</Text><FarmButton label={evidence ? 'Submit for review' : 'Post opportunity'} disabled /></>;
}
export const ui = StyleSheet.create({
  pageFooter: { width: '100%', maxWidth: MobileLayout.contentWidth + MobileLayout.pagePadding * 2, alignSelf: 'center', borderTopWidth: 1, borderColor: Colors.light.gray5, paddingVertical: 16, gap: 8 },
  brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingTop: 12, paddingBottom: 16 },
  logo: { width: 36, height: 36, borderWidth: 1, borderColor: Colors.light.gray4, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  brandText: { fontFamily: Fonts.sans, fontSize: 22, fontWeight: '700', color: Colors.light.forest },
  pageHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconTile: { width: 28, height: 28, borderRadius: 9, backgroundColor: Colors.light.mist, alignItems: 'center', justifyContent: 'center' },
  primaryButton: { width: '100%', minHeight: 48, borderRadius: 100, backgroundColor: Colors.light.primary, padding: 12, alignItems: 'center', justifyContent: 'center' },
  disabledButton: { backgroundColor: Colors.light.gray5 },
  buttonText: { fontFamily: Fonts.sans, fontSize: 16, fontWeight: '700', color: Colors.light.white, textAlign: 'center' },

  screen: { flex: 1, backgroundColor: Colors.light.canvas },
  scroll: { flexGrow: 1, alignItems: 'center', padding: 20 },
  page: { gap: 16, width: '100%', maxWidth: MobileLayout.contentWidth, paddingBottom: 16 },
  navigation: { width: '92%', maxWidth: MobileLayout.contentWidth, alignSelf: 'center', flexDirection: 'row', gap: 8, paddingHorizontal: 8, paddingVertical: 8, marginBottom: 8, borderRadius: 40, backgroundColor: Colors.light.white, shadowColor: Colors.light.forest, shadowOpacity: 0.08, shadowRadius: 16, shadowOffset: { width: 0, height: 4 } },
  activeTab: { backgroundColor: Colors.light.forest },
  activeTabLabel: { color: Colors.light.accent, fontWeight: '700' },
  tab: { flex: 1, minWidth: 0, minHeight: MobileLayout.minTouchTarget, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, paddingVertical: 4, gap: 4, borderRadius: 24 },
  categories: { gap: 8, paddingVertical: 4 },
  category: { alignItems: 'center', width: 54, gap: 6 },
  categoryIcon: { borderWidth: 2, borderColor: Colors.light.gray4, borderRadius: 32, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  categoryLabel: { textAlign: 'center', fontSize: 12 },
  brandTitle: { flex: 1, flexShrink: 1, minWidth: 0 },
  header: { flexDirection: 'row', gap: 14, alignItems: 'center', paddingBottom: 18, borderBottomWidth: 1, borderColor: Colors.light.gray5 },
  grow: { flex: 1, minWidth: 0 },
  backButton: { minWidth: MobileLayout.minTouchTarget, minHeight: MobileLayout.minTouchTarget, justifyContent: 'center', alignItems: 'center' },
  back: { fontSize: 36, color: Colors.light.primary },
  title: { fontFamily: Fonts.sans, fontSize: 24, fontWeight: '700', color: Colors.light.forest },
  heading: { fontFamily: Fonts.sans, fontSize: 20, fontWeight: '700', color: Colors.light.forest },
  muted: { fontFamily: Fonts.sans, fontSize: 13, lineHeight: 20, color: Colors.light.gray2 },
  body: { fontFamily: Fonts.sans, fontSize: 14, lineHeight: 21, color: Colors.light.forest },
  card: { borderWidth: 1, borderColor: Colors.light.gray5, borderRadius: 24, backgroundColor: Colors.light.white, padding: 16, gap: 16 },
  cardTitle: { flexShrink: 1, fontFamily: Fonts.sans, fontWeight: '700', fontSize: 15, color: Colors.light.forest },
  field: { gap: 8, width: '100%', minWidth: 0 }, label: { fontFamily: Fonts.sans, fontSize: 14, fontWeight: '700', color: Colors.light.forest },
  input: { borderWidth: 1, borderColor: Colors.light.gray5, borderRadius: 100, padding: 12, minHeight: 48, fontFamily: Fonts.sans, fontSize: 14, color: Colors.light.forest },
  multiline: { borderRadius: 24, minHeight: 100, textAlignVertical: 'top' },
  inputError: { borderColor: Colors.light.danger },
  error: { fontFamily: Fonts.sans, fontSize: 13, lineHeight: 20, color: Colors.light.danger },
  row: { flexDirection: 'row', gap: 12, flexWrap: 'wrap', alignItems: 'center' },
  chip: { backgroundColor: Colors.light.mist, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  green: { fontFamily: Fonts.sans, color: Colors.light.primary, fontSize: 13, fontWeight: '700' },
});
