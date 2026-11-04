import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Button } from '@/components/button';
import { SproutIcon } from '@/components/icons';
import { Fonts, MobileLayout } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';

export function FarmPage({ title, children }: { title: string; children: ReactNode }) {
  const router = useRouter();
  const { farm } = useAuth();
  return <SafeAreaView style={ui.screen}>
    <KeyboardAvoidingView style={ui.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.scroll}>
        <View style={ui.page}>
        <View style={ui.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to dashboard" onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/home');
          }} style={ui.backButton}><Text style={ui.back}>‹</Text></Pressable>
          <View style={ui.grow}><Text accessibilityRole="header" style={ui.title}>{title}</Text><Text style={ui.muted}>{farm?.farm_name ?? 'Your farm'}</Text></View>
          <SproutIcon />
        </View>
        {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return <View style={ui.card}>{title && <Text accessibilityRole="header" style={ui.cardTitle}>{title}</Text>}{children}</View>;
}
export function Field({ label, value, onChangeText, placeholder = '', multiline = false, numeric = false, keyboardType, maxLength, editable = true, error }: {
  label: string; value: string; onChangeText: (value: string) => void; placeholder?: string; multiline?: boolean; numeric?: boolean;
  keyboardType?: KeyboardTypeOptions; maxLength?: number; editable?: boolean; error?: string;
}) {
  return <View style={ui.field}><Text style={ui.label}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#828282" multiline={multiline} keyboardType={keyboardType ?? (numeric ? 'number-pad' : 'default')} maxLength={maxLength} editable={editable} style={[ui.input, multiline && ui.multiline, !!error && ui.inputError]} />{!!error && <Text style={ui.error}>{error}</Text>}</View>;
}
export function Unavailable({ evidence = false }: { evidence?: boolean }) {
  return <><Text style={ui.muted}>{evidence ? 'Uploads and review submission are not available yet. Answers stay on this page only and are cleared when you leave.' : 'Publishing and saved drafts are not available yet. This preview is not saved and is cleared when you leave.'}</Text><Button label={evidence ? 'Submit for review' : 'Post opportunity'} disabled /></>;
}
export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  scroll: { flexGrow: 1, alignItems: 'center', padding: MobileLayout.pagePadding },
  page: { gap: 20, width: '100%', maxWidth: MobileLayout.contentWidth, paddingBottom: 16 },
  navigation: { width: '100%', maxWidth: MobileLayout.contentWidth + MobileLayout.pagePadding * 2, alignSelf: 'center', flexDirection: 'row', paddingHorizontal: MobileLayout.pagePadding, paddingVertical: 8, borderTopWidth: 1, borderColor: '#E0E0E0' },
  tab: { flex: 1, minWidth: 0, minHeight: MobileLayout.minTouchTarget, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  categories: { gap: 12, paddingVertical: 4 },
  category: { alignItems: 'center', width: 76, gap: 8 },
  categoryIcon: { borderWidth: 2, borderColor: '#BDBDBD', borderRadius: 40, padding: 16 },
  categoryLabel: { textAlign: 'center', fontSize: 12 },
  brandTitle: { flex: 1, flexShrink: 1, minWidth: 0 },
  header: { flexDirection: 'row', gap: 14, alignItems: 'center', paddingBottom: 18, borderBottomWidth: 1, borderColor: '#E0E0E0' },
  grow: { flex: 1, minWidth: 0 },
  backButton: { minWidth: MobileLayout.minTouchTarget, minHeight: MobileLayout.minTouchTarget, justifyContent: 'center', alignItems: 'center' },
  back: { fontSize: 36, color: '#62A12F' },
  title: { fontFamily: Fonts.sans, fontSize: 26, fontWeight: '700', color: '#333333' },
  heading: { fontFamily: Fonts.sans, fontSize: 23, fontWeight: '700', color: '#333333' },
  muted: { fontFamily: Fonts.mono, fontSize: 13, lineHeight: 20, color: '#828282' },
  body: { fontFamily: Fonts.mono, fontSize: 15, lineHeight: 23, color: '#333333' },
  card: { borderWidth: 1, borderColor: '#E0E0E0', borderRadius: 16, padding: 18, gap: 18 },
  cardTitle: { fontFamily: Fonts.mono, fontWeight: '700', fontSize: 17, color: '#333333' },
  field: { gap: 8, width: '100%', minWidth: 0 }, label: { fontFamily: Fonts.mono, fontSize: 14, fontWeight: '700', color: '#333333' },
  input: { borderWidth: 1, borderColor: '#D4D4D4', borderRadius: 10, padding: 12, minHeight: 48, fontFamily: Fonts.mono, fontSize: 14, color: '#333333' },
  multiline: { minHeight: 100, textAlignVertical: 'top' },
  inputError: { borderColor: '#EB5757' },
  error: { fontFamily: Fonts.mono, fontSize: 13, lineHeight: 20, color: '#EB5757' },
  row: { flexDirection: 'row', gap: 12, flexWrap: 'wrap', alignItems: 'center' },
  chip: { backgroundColor: '#DDF2DF', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  green: { fontFamily: Fonts.mono, color: '#62A12F', fontSize: 13, fontWeight: '700' },
});
