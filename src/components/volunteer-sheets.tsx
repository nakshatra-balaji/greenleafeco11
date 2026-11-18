// The sign-up and cancel bottom sheets (Figma community-volunteer-signup-sheet
// and -cancel-sheet; GLE-181), on the ui-spec §3.7 bottom sheet: drag handle,
// ×, title, one sentence, a Mist summary card, one action, and a text link.
// TODO(design): ui-spec §3.7 and §4.2 put destructive confirmations in a modal;
// the cancel frame uses this sheet with a red action, which is what's built.

import { type RefObject, useEffect, useRef } from 'react';
import { AccessibilityInfo, findNodeHandle, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { VolunteerCloseIcon } from '@/components/icons';
import { VolunteerButton, type VolunteerButtonTone } from '@/components/volunteer-ui';
import { MobileLayout, Radii, Sizes, Typography } from '@/constants/theme';
import { VolunteerLayout } from '@/constants/volunteer-layout';
import type { OpportunityItem } from '@/hooks/use-volunteer';
import { useTheme } from '@/hooks/use-theme';
import { cardSchedule } from '@/utils/volunteer';

/** Moves screen-reader (or keyboard, on web) focus back to the control that opened a sheet. */
export function returnFocus(trigger: RefObject<View | null>) {
  const target = trigger.current;
  if (!target) return;
  if (Platform.OS === 'web') {
    (target as unknown as { focus?: () => void }).focus?.();
    return;
  }
  const node = findNodeHandle(target);
  if (node) AccessibilityInfo.setAccessibilityFocus(node);
}

interface VolunteerSheetProps {
  visible: boolean;
  title: string;
  description: string;
  opportunity: OpportunityItem;
  actionLabel: string;
  actionTone: VolunteerButtonTone;
  linkLabel: string;
  onAction: () => void;
  onClose: () => void;
  /** The button that opened the sheet; focus returns there when it closes. */
  trigger: RefObject<View | null>;
}

function VolunteerSheet({ visible, title, description, opportunity, actionLabel, actionTone, linkLabel, onAction, onClose, trigger }: VolunteerSheetProps) {
  const theme = useTheme();
  const wasVisible = useRef(visible);
  useEffect(() => {
    if (wasVisible.current && !visible) returnFocus(trigger);
    wasVisible.current = visible;
  }, [visible, trigger]);

  return (
    // The Modal keeps focus inside the sheet; onRequestClose handles Android back and Escape on web (ui-spec §5).
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Close ${title.toLowerCase().replace(/\?$/, '')}`}
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.backdrop }]}
        />
        <View testID="volunteer-sheet" accessibilityViewIsModal style={[styles.sheet, { backgroundColor: theme.white }]}>
          <View style={styles.handleRegion}>
            <View style={[styles.handle, { backgroundColor: theme.gray5 }]} />
          </View>
          <View style={styles.titleRow}>
            <Text accessibilityRole="header" style={[Typography.heading5, styles.grow, { color: theme.forest }]}>
              {title}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.close}>
              <VolunteerCloseIcon />
            </Pressable>
          </View>
          <Text style={[Typography.homeBody, { color: theme.gray2 }]}>{description}</Text>
          <View style={[styles.summary, { backgroundColor: theme.mist }]}>
            <Text style={[Typography.homeSmall, { color: theme.forest }]}>{opportunity.title}</Text>
            <View>
              <Text style={[Typography.homeCaption, { color: theme.gray2 }]}>{opportunity.farm.name}</Text>
              <Text style={[Typography.homeCaption, { color: theme.gray2 }]}>{cardSchedule(opportunity)}</Text>
            </View>
          </View>
          <VolunteerButton label={actionLabel} tone={actionTone} bold onPress={onAction} />
          <Pressable accessibilityRole="button" accessibilityLabel={linkLabel} onPress={onClose} style={styles.link}>
            <Text style={[Typography.homeSmall, styles.centered, { color: theme.forest }]}>{linkLabel}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

type SheetProps = Omit<VolunteerSheetProps, 'title' | 'description' | 'actionLabel' | 'actionTone' | 'linkLabel'>;

export function SignUpSheet(props: SheetProps) {
  return (
    <VolunteerSheet
      {...props}
      title="Confirm sign-up"
      description="Save your spot and lend a hand."
      actionLabel="Confirm sign-up"
      actionTone="lime"
      linkLabel="Cancel"
    />
  );
}

export function CancelSheet(props: SheetProps) {
  return (
    <VolunteerSheet
      {...props}
      title="Cancel sign-up?"
      description="Your spot will open for someone else."
      actionLabel="Cancel sign-up"
      actionTone="danger"
      linkLabel="Keep my spot"
    />
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    width: '100%',
    maxWidth: MobileLayout.contentWidth,
    padding: VolunteerLayout.bottomActionPadding,
    gap: VolunteerLayout.sheetGap,
    borderTopLeftRadius: Radii.homeCommunity,
    borderTopRightRadius: Radii.homeCommunity,
  },
  handleRegion: { alignItems: 'center' },
  // TODO(design): the frame's handle is 40px wide; the shared token is 36px.
  handle: { width: Sizes.sheetHandleWidth, height: Sizes.sheetHandleHeight, borderRadius: Radii.round },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: VolunteerLayout.textGap },
  grow: { flex: 1, minWidth: 0 },
  close: { width: MobileLayout.minTouchTarget, height: MobileLayout.minTouchTarget, alignItems: 'center', justifyContent: 'center', marginRight: -(MobileLayout.minTouchTarget - Sizes.homeIcon) / 2 },
  summary: { padding: VolunteerLayout.summaryPadding, gap: VolunteerLayout.textGap, borderRadius: Radii.homeCommunity },
  link: { minHeight: MobileLayout.minTouchTarget, justifyContent: 'center' },
  centered: { textAlign: 'center' },
});
