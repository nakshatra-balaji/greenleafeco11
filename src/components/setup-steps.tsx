import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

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
  const theme = useTheme();

  return (
    <View
      accessibilityLabel={`Step ${current} of ${STEPS.length}: ${STEPS[current - 1]}`}
      style={styles.section}
    >
      <View style={styles.nodes}>
        {STEPS.map((label, index) => {
          const step = index + 1;
          const done = step < current || (step === current && currentComplete);
          const active = step === current && !currentComplete;

          return (
            <View
              key={label}
              style={styles.node}
              accessible={false}
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
            >
              <View
                style={[
                  styles.circle,
                  {
                    backgroundColor: done ? theme.primary : theme.white,
                    borderColor: done || active ? theme.primary : theme.gray4,
                  },
                ]}
              >
                <ThemedText
                  style={[
                    active || done ? styles.bold : styles.regular,
                    { color: done ? theme.white : active ? theme.primary : theme.gray3 },
                  ]}
                >
                  {done ? '✓' : step}
                </ThemedText>
              </View>
              <ThemedText
                style={[
                  active ? styles.bold : styles.regular,
                  { color: active ? theme.primary : theme.gray3 },
                ]}
              >
                {label}
              </ThemedText>
            </View>
          );
        })}
      </View>
      <View style={[styles.track, { backgroundColor: theme.borderSubtle }]}>
        <View
          style={[
            styles.fill,
            { backgroundColor: theme.primary, width: `${(current / STEPS.length) * 100}%` },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    width: '100%',
    gap: 12,
    paddingVertical: Spacing.two,
  },
  nodes: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.two,
  },
  node: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.one,
  },
  circle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bold: {
    ...Typography.homeSmallBold,
  },
  regular: {
    ...Typography.homeSmall,
  },
  track: {
    height: 4,
    borderRadius: 2,
  },
  fill: {
    height: 4,
    borderRadius: 2,
  },
});
