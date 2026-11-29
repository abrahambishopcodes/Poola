import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { makeStyles, useTheme } from '@/theme';

export type ToggleProps = {
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** Required: a switch with no name is useless to screen readers. */
  label: string;
  disabled?: boolean;
  /**
   * Set false when a parent row owns the press. The track still shows the
   * state but is hidden from assistive tech, so the row speaks as one switch.
   */
  interactive?: boolean;
};

/**
 * A pill track with a round thumb. On is the primary fill; off is a muted
 * track with a hairline ring. The thumb slides in 150ms, or jumps under
 * Reduce Motion. Used in settings rows, always paired with a ListRow.
 */
export function Toggle({
  value,
  onValueChange,
  label,
  disabled = false,
  interactive = true,
}: ToggleProps) {
  const theme = useTheme();
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(value ? 1 : 0);

  // Geometry comes from tokens: a 52×36 track around a 24 thumb, with a 1dp
  // ring on each side. The thumb travels the space left over.
  const trackWidth = theme.size.touch + theme.space['2xs'];
  const trackHeight = theme.size.iconSm + theme.space.md;
  const thumbSize = theme.size.iconSm + theme.space['2xs'];
  const inset = theme.space['2xs'];
  const travel = trackWidth - thumbSize - inset * 2 - 2;

  useEffect(() => {
    const target = value ? 1 : 0;
    if (reduceMotion) {
      progress.set(target);
      return;
    }
    progress.set(
      withTiming(target, {
        duration: theme.motion.duration.fast,
        easing: theme.motion.easing.out,
      }),
    );
  }, [value, reduceMotion, progress, theme]);

  const thumb = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.get() * travel }],
  }));

  const visual = (
    <View
      style={[
        styles.track,
        {
          width: trackWidth,
          height: trackHeight,
          backgroundColor: value ? theme.colors.primary : theme.colors.surfaceMuted,
        },
        !value && styles.trackOff,
      ]}
    >
      <Animated.View
        style={[
          styles.thumb,
          {
            width: thumbSize,
            height: thumbSize,
            backgroundColor: value ? theme.colors.textOnPrimary : theme.colors.textMute,
          },
          thumb,
        ]}
      />
    </View>
  );

  if (!interactive) {
    return (
      <View
        style={styles.wrap}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {visual}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      hitSlop={(theme.size.touch - trackHeight) / 2}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onValueChange(!value);
      }}
      style={[styles.wrap, disabled && styles.disabled]}
    >
      {visual}
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { alignItems: 'flex-start', justifyContent: 'center' },
  track: {
    borderRadius: t.radius.pill,
    borderWidth: 1,
    borderColor: 'transparent',
    padding: t.space['2xs'],
    justifyContent: 'center',
  },
  trackOff: { borderColor: t.colors.lineStrong },
  thumb: { borderRadius: t.radius.pill },
  disabled: { opacity: 0.45 },
}));
