// The sign-up and cancel sheets (Figma community-volunteer-signup-sheet): a
// white card over the page with the title, one sentence, the opportunity on
// the canvas color, one small action, and a text link.
// TODO(design): ui-spec §3.7 and §4.2 put destructive confirmations in a modal;
// cancelling uses this sheet with a red action, which is what's built.

import { type RefObject, useEffect, useRef } from 'react';
import { AccessibilityInfo, findNodeHandle, Platform, StyleSheet, Text, View } from 'react-native';

import {
  CommunityButton,
  type CommunityButtonTone,
  CommunitySheet,
  CommunitySheetLink,
  CommunitySheetSummary,
} from '@/components/community-ui';
import { CommunityColors, CommunityType } from '@/constants/community-theme';
import type { OpportunityItem } from '@/hooks/use-volunteer';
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
  actionTone: CommunityButtonTone;
  linkLabel: string;
  onAction: () => void;
  onClose: () => void;
  /** The button that opened the sheet; focus returns there when it closes. */
  trigger: RefObject<View | null>;
}

function VolunteerSheet({ visible, title, description, opportunity, actionLabel, actionTone, linkLabel, onAction, onClose, trigger }: VolunteerSheetProps) {
  const wasVisible = useRef(visible);
  useEffect(() => {
    if (wasVisible.current && !visible) returnFocus(trigger);
    wasVisible.current = visible;
  }, [visible, trigger]);

  return (
    <CommunitySheet
      visible={visible}
      closeLabel={`Close ${title.toLowerCase().replace(/\?$/, '')}`}
      onClose={onClose}
      testID="volunteer-sheet"
    >
      <Text accessibilityRole="header" style={[CommunityType.heading, styles.forest]}>
        {title}
      </Text>
      <Text style={[CommunityType.body, styles.muted]}>{description}</Text>
      <CommunitySheetSummary>
        <Text style={[CommunityType.subheading, styles.forest]}>{opportunity.title}</Text>
        <View>
          <Text style={[CommunityType.caption, styles.muted]}>{opportunity.farm.name}</Text>
          <Text style={[CommunityType.caption, styles.muted]}>{cardSchedule(opportunity)}</Text>
        </View>
      </CommunitySheetSummary>
      <CommunityButton size="small" label={actionLabel} tone={actionTone} onPress={onAction} />
      <CommunitySheetLink label={linkLabel} onPress={onClose} />
    </CommunitySheet>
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
      actionTone="leaf"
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
  forest: { color: CommunityColors.forest },
  muted: { color: CommunityColors.darkGray },
});
