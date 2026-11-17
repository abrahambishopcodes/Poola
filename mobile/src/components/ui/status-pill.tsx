import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { makeStyles, useTheme } from '@/theme';

import { Text } from './text';

export type PillStatus = 'paid' | 'owes' | 'part' | 'pending';

const labels: Record<PillStatus, string> = {
  paid: 'PAID',
  owes: 'Owes',
  part: 'Part',
  pending: 'Pending',
};

export type StatusPillProps = {
  status: PillStatus;
  /** Override the label (e.g. "Settled", "Overdue"). Keep it to one word. */
  label?: string;
  /**
   * The signature moment: the PAID pill lands with a stamp and a success
   * haptic. Set only at the instant something becomes paid, never on lists
   * that merely render paid items.
   */
  land?: boolean;
};

/**
 * Status, at a glance. Lime fill means settled and nothing else.
 * Owes is rust text with a rust ring, never a fill: owing is not shameful.
 */
export function StatusPill({ status, label, land = false }: StatusPillProps) {
  const theme = useTheme();
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(land && !reduceMotion ? 1.5 : 1);
  const opacity = useSharedValue(land && !reduceMotion ? 0 : 1);

  useEffect(() => {
    if (!land) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (reduceMotion) return;
    const { slow } = theme.motion.duration;
    const easing = theme.motion.easing.out;
    opacity.set(withDelay(80, withTiming(1, { duration: slow * 0.4, easing })));
    scale.set(withDelay(
      80,
      withSequence(
        withTiming(0.94, { duration: slow * 0.6, easing }),
        withTiming(1, { duration: slow * 0.6, easing }),
      ),
    ));
  }, [land, reduceMotion, opacity, scale, theme]);

  const animated = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ scale: scale.get() }],
  }));

  const text = label ?? labels[status];

  return (
    <Animated.View
      style={[styles.base, styles[status], animated]}
      accessible
      accessibilityLabel={text}
    >
      <Text variant="pill" color={pillColor(status)} numberOfLines={1}>
        {status === 'paid' ? text.toUpperCase() : text}
      </Text>
    </Animated.View>
  );
}

function pillColor(status: PillStatus) {
  if (status === 'paid') return 'textOnSettled' as const;
  if (status === 'owes') return 'due' as const;
  return 'textMute' as const;
}

const useStyles = makeStyles((t) => ({
  base: {
    minHeight: t.size.pillHeight,
    minWidth: 60,
    paddingHorizontal: t.space.sm,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  paid: { backgroundColor: t.colors.settled },
  // 30% rust ring, as on the web.
  owes: { borderWidth: 1, borderColor: `${t.colors.due}4D` },
  part: { borderWidth: 1, borderColor: t.colors.lineStrong },
  pending: { borderWidth: 1, borderColor: t.colors.line, borderStyle: 'dashed' },
}));
