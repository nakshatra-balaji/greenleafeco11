// Bottom sheet for choosing one option (the reviewer queue's criterion filter
// and sort). TODO(design): neither sheet is in the frames; this follows the
// ui-spec §3.7 bottom sheet (drag handle, ×, title, one sentence) in Calm shape,
// and applies a choice as soon as it's tapped instead of using a primary button.

import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { ReviewerLayout } from '@/constants/reviewer-layout';
import { HomeLayout, MobileLayout, Sizes, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface SheetOption<T extends string> {
  value: T;
  label: string;
}

export interface ReviewQueueSheetProps<T extends string> {
  visible: boolean;
  title: string;
  description: string;
  options: SheetOption<T>[];
  selected: T;
  onSelect: (value: T) => void;
  onClose: () => void;
}

export function ReviewQueueSheet<T extends string>({
  visible,
  title,
  description,
  options,
  selected,
  onSelect,
  onClose,
}: ReviewQueueSheetProps<T>) {
  const theme = useTheme();
  return (
    // onRequestClose handles Android back and Escape on web (ui-spec §5).
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Close ${title.toLowerCase()}`}
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.backdrop }]}
        />
        <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: theme.white }]}>
          <View style={[styles.handle, { backgroundColor: theme.gray5 }]} />
          <View style={styles.titleRow}>
            <Text accessibilityRole="header" style={[Typography.homeTitle, styles.grow, { color: theme.forest }]}>
              {title}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.close}>
              <Text style={[Typography.homeTitle, { color: theme.forest }]}>×</Text>
            </Pressable>
          </View>
          <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>{description}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={title} style={styles.options}>
            {options.map((option) => {
              const checked = option.value === selected;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityLabel={option.label}
                  accessibilityState={{ checked }}
                  onPress={() => onSelect(option.value)}
                  style={[styles.option, { backgroundColor: checked ? theme.mist : theme.white, borderColor: theme.borderSubtle }]}
                >
                  <View style={[styles.radio, { borderColor: theme.forest }]}>
                    {checked && <View style={[styles.radioDot, { backgroundColor: theme.forest }]} />}
                  </View>
                  <Text style={[checked ? Typography.homeSmallBold : Typography.homeSmall, styles.grow, { color: theme.forest }]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    width: '100%',
    maxWidth: MobileLayout.contentWidth,
    borderTopLeftRadius: ReviewerLayout.cardRadius,
    borderTopRightRadius: ReviewerLayout.cardRadius,
    padding: HomeLayout.sheetPadding,
    gap: HomeLayout.queueGap,
  },
  handle: { alignSelf: 'center', width: Sizes.sheetHandleWidth, height: Sizes.sheetHandleHeight, borderRadius: Sizes.sheetHandleHeight },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.itemGap },
  grow: { flex: 1, minWidth: 0 },
  close: { minWidth: MobileLayout.minTouchTarget, minHeight: MobileLayout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  options: { gap: HomeLayout.itemGap },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HomeLayout.queueGap,
    minHeight: MobileLayout.minTouchTarget,
    paddingHorizontal: HomeLayout.queueCardPadding,
    borderWidth: Sizes.hairline,
    borderRadius: ReviewerLayout.cardRadius,
  },
  radio: {
    width: Sizes.radioOuter,
    height: Sizes.radioOuter,
    borderRadius: Sizes.radioOuter / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: { width: Sizes.radioInner, height: Sizes.radioInner, borderRadius: Sizes.radioInner / 2 },
});
