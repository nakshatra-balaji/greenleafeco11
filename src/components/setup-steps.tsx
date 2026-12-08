import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';

const STEPS = ['Contact', 'Location', 'Profile'];

type SetupStepsProps = {
  /** The current step, from 1 to 3. */
  current: number;
  /** Whether the current step's fields are complete, which shows its circle checked. */
  currentComplete?: boolean;
};

/**
 * Farm setup's step indicator (prototype setup-step frames): numbered circles
 * for Contact, Location, and Profile, and a bar filled up to the current step.
 * The prototype's Products step moved to the farm dashboard (team decision,
 * 2026-11-03).
 */
export function SetupSteps({ current, currentComplete = false }: SetupStepsProps) {
  return (
    <View
      accessibilityLabel={`Step ${current} of ${STEPS.length}: ${STEPS[current - 1]}`}
      style={styles.section}
    >
      <View style={styles.nodes}>
        {STEPS.map((label, index) => {
          const step = index + 1;
          const done = step < current || (step === current && currentComplete);
          const reached = step <= current;

          return (
            <View
              key={label}
              style={styles.node}
              accessible={false}
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
            >
              {/* TODO(design): the frames show no finished step; it keeps the leaf ring with a check. */}
              <View style={[styles.circle, { borderColor: reached ? Wundergrow.leaf : Wundergrow.mist }]}>
                <ThemedText style={[styles.number, { color: reached ? Wundergrow.leaf : Wundergrow.mist }]}>
                  {done ? '✓' : step}
                </ThemedText>
              </View>
              <ThemedText style={[styles.label, { color: step === current ? Wundergrow.forest : Wundergrow.darkGray }]}>
                {label}
              </ThemedText>
            </View>
          );
        })}
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${(current / STEPS.length) * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { width: '100%', gap: 12, paddingVertical: 8 },
  nodes: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8 },
  node: { alignItems: 'center', gap: 4 },
  circle: {
    width: WundergrowLayout.stepNode,
    height: WundergrowLayout.stepNode,
    borderRadius: WundergrowLayout.controlRadius,
    borderWidth: WundergrowLayout.stepBorder,
    backgroundColor: Wundergrow.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Mist numbers on white are 2.26:1 (reported); the frames draw them so.
  number: WundergrowType.subheading,
  label: WundergrowType.small,
  track: { height: WundergrowLayout.progressHeight, borderRadius: WundergrowLayout.cardRadius, borderWidth: 1, borderColor: Wundergrow.mist, backgroundColor: Wundergrow.white, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: WundergrowLayout.cardRadius, backgroundColor: Wundergrow.leaf },
});
