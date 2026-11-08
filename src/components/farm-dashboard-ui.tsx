import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { SproutIcon } from '@/components/icons';
import { Colors, Fonts, MobileLayout } from '@/constants/theme';
import { PracticeIcon, type PracticeIconName } from '@/components/practice-icon';

export function FarmPage({ title, children, onBack, footer, navigation }: { title?: string; children: ReactNode; onBack?: () => void; footer?: ReactNode; navigation?: ReactNode }) {
  const router = useRouter();
  return <SafeAreaView style={ui.screen}>
    <KeyboardAvoidingView style={ui.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.scroll}>
        <View style={ui.page}>
        <FarmBrand />
        {title && <View style={ui.pageHeading}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to dashboard" onPress={() => {
            if (onBack) { onBack(); return; }
            if (router.canGoBack()) router.back();
            else router.replace('/home');
          }} style={ui.backButton}><Text style={ui.back}>‹</Text></Pressable>
          <Text accessibilityRole="header" style={[ui.title, ui.grow]}>{title}</Text>
        </View>}
        {children}
        </View>
      </ScrollView>
      {footer && <View style={ui.pageFooter}>{footer}</View>}
      {navigation}
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
export function FarmBrand() {
  return <View style={ui.brand}><View style={ui.logo}><SproutIcon /></View><Text accessibilityRole="header" style={ui.brandText}>Green Leaf</Text></View>;
}
export function FarmButton({ label, onPress, disabled = false, accessibilityLabel }: {
  label: string; onPress?: () => void; disabled?: boolean; accessibilityLabel?: string;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [ui.primaryButton, disabled && ui.disabledButton, pressed && { opacity: 0.8 }]}>
    <Text style={[ui.buttonText, disabled && { color: Colors.light.gray3 }]}>{label.replace(/^＋ /, '')}</Text>
  </Pressable>;
}
export function Card({ title, icon, children }: { title?: string; icon?: PracticeIconName; children: ReactNode }) {
  return <View style={ui.card}>{title && <View style={ui.cardHeading}>{icon && <View style={ui.iconTile}><PracticeIcon name={icon} size={20} /></View>}<Text accessibilityRole="header" style={ui.cardTitle}>{title}</Text></View>}{children}</View>;
}
export function Field({ label, value, onChangeText, placeholder = '', multiline = false, numeric = false, keyboardType, maxLength, editable = true, error }: {
  label: string; value: string; onChangeText: (value: string) => void; placeholder?: string; multiline?: boolean; numeric?: boolean;
  keyboardType?: KeyboardTypeOptions; maxLength?: number; editable?: boolean; error?: string;
}) {
  return <View style={ui.field}><Text style={ui.label}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={Colors.light.gray3} multiline={multiline} keyboardType={keyboardType ?? (numeric ? 'number-pad' : 'default')} maxLength={maxLength} editable={editable} style={[ui.input, multiline && ui.multiline, !!error && ui.inputError]} />{!!error && <Text style={ui.error}>{error}</Text>}</View>;
}
export function Unavailable({ evidence = false }: { evidence?: boolean }) {
  return <><Text style={ui.muted}>{evidence ? 'Uploads and review submission are not available yet. Answers stay on this page only and are cleared when you leave.' : 'Publishing and saved drafts are not available yet. This preview is not saved and is cleared when you leave.'}</Text><FarmButton label={evidence ? 'Submit for review' : 'Post opportunity'} disabled /></>;
}
export const ui = StyleSheet.create({
  pageFooter: { width: '100%', maxWidth: MobileLayout.contentWidth + MobileLayout.pagePadding * 2, alignSelf: 'center', borderTopWidth: 1, borderColor: Colors.light.gray5, padding: MobileLayout.pagePadding, gap: 8 },
  brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingTop: 12, paddingBottom: 16 },
  logo: { width: 46, height: 46, borderWidth: 1, borderColor: Colors.light.gray4, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  brandText: { fontFamily: Fonts.sans, fontSize: 28, fontWeight: '700', color: Colors.light.gray1 },
  pageHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconTile: { width: 34, height: 34, borderRadius: 9, backgroundColor: Colors.light.mist, alignItems: 'center', justifyContent: 'center' },
  primaryButton: { width: '100%', minHeight: 64, borderRadius: 12, backgroundColor: Colors.light.primary, padding: 16, alignItems: 'center', justifyContent: 'center' },
  disabledButton: { backgroundColor: Colors.light.gray5 },
  buttonText: { fontFamily: Fonts.mono, fontSize: 19, fontWeight: '700', color: Colors.light.white, textAlign: 'center' },

  screen: { flex: 1, backgroundColor: Colors.light.white },
  scroll: { flexGrow: 1, alignItems: 'center', padding: MobileLayout.pagePadding },
  page: { gap: 24, width: '100%', maxWidth: MobileLayout.contentWidth, paddingBottom: 16 },
  navigation: { width: '100%', maxWidth: MobileLayout.contentWidth + MobileLayout.pagePadding * 2, alignSelf: 'center', flexDirection: 'row', paddingHorizontal: MobileLayout.pagePadding, paddingVertical: 12, borderTopWidth: 1, borderColor: Colors.light.gray5 },
  tab: { flex: 1, minWidth: 0, minHeight: MobileLayout.minTouchTarget, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  categories: { gap: 12, paddingVertical: 4 },
  category: { alignItems: 'center', width: 62, gap: 8 },
  categoryIcon: { borderWidth: 2, borderColor: Colors.light.gray4, borderRadius: 32, width: 58, height: 58, alignItems: 'center', justifyContent: 'center' },
  categoryLabel: { textAlign: 'center', fontSize: 12 },
  brandTitle: { flex: 1, flexShrink: 1, minWidth: 0 },
  header: { flexDirection: 'row', gap: 14, alignItems: 'center', paddingBottom: 18, borderBottomWidth: 1, borderColor: Colors.light.gray5 },
  grow: { flex: 1, minWidth: 0 },
  backButton: { minWidth: MobileLayout.minTouchTarget, minHeight: MobileLayout.minTouchTarget, justifyContent: 'center', alignItems: 'center' },
  back: { fontSize: 36, color: Colors.light.primary },
  title: { fontFamily: Fonts.sans, fontSize: 30, fontWeight: '700', color: Colors.light.gray1 },
  heading: { fontFamily: Fonts.sans, fontSize: 23, fontWeight: '700', color: Colors.light.gray1 },
  muted: { fontFamily: Fonts.mono, fontSize: 13, lineHeight: 20, color: Colors.light.gray3 },
  body: { fontFamily: Fonts.mono, fontSize: 15, lineHeight: 23, color: Colors.light.gray1 },
  card: { borderWidth: 1, borderColor: Colors.light.gray5, borderRadius: 16, padding: 20, gap: 20 },
  cardTitle: { fontFamily: Fonts.mono, fontWeight: '700', fontSize: 17, color: Colors.light.gray1 },
  field: { gap: 8, width: '100%', minWidth: 0 }, label: { fontFamily: Fonts.mono, fontSize: 14, fontWeight: '700', color: Colors.light.gray1 },
  input: { borderWidth: 1, borderColor: Colors.light.gray5, borderRadius: 10, padding: 12, minHeight: 56, fontFamily: Fonts.mono, fontSize: 16, color: Colors.light.gray1 },
  multiline: { minHeight: 100, textAlignVertical: 'top' },
  inputError: { borderColor: Colors.light.danger },
  error: { fontFamily: Fonts.mono, fontSize: 13, lineHeight: 20, color: Colors.light.danger },
  row: { flexDirection: 'row', gap: 12, flexWrap: 'wrap', alignItems: 'center' },
  chip: { backgroundColor: Colors.light.mist, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  green: { fontFamily: Fonts.mono, color: Colors.light.primary, fontSize: 13, fontWeight: '700' },
});
