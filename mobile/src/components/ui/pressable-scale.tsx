import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme';

export type PressableScaleProps = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  /** Outer box: margin, shadow, size. Receives the press scale. */
  style?: StyleProp<ViewStyle>;
  /** Inner pressable: radius, fill, padding. Clips the Android ripple. */
  contentStyle?: StyleProp<ViewStyle>;
  /** Ripple colour on Android. */
  rippleColor?: string;
  /** Light haptic tick on press. Use for commits, not navigation. */
  haptic?: boolean;
  /** Scale down on press. Off for full-width rows, where it reads as jitter. */
  scale?: boolean;
};

/**
 * The shared press primitive: Android ripple, a short scale on press (skipped
 * under Reduce Motion), optional haptic. Buttons, chips and cards build on it.
 */
export function PressableScale({
  children,
  style,
  contentStyle,
  rippleColor,
  haptic = false,
  scale: scaleEnabled = true,
  onPressIn,
  onPressOut,
  onPress,
  disabled,
  ...rest
}: PressableScaleProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const animate = scaleEnabled && !reduceMotion;

  return (
    <Animated.View style={[style, animate && animated]}>
      <Pressable
        disabled={disabled}
        android_ripple={{ color: rippleColor ?? theme.colors.ripple, foreground: true }}
        onPressIn={(e) => {
          if (animate) {
            scale.set(
              withTiming(theme.motion.pressScale, {
                duration: theme.motion.duration.fast,
                easing: theme.motion.easing.out,
              }),
            );
          }
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          if (animate) {
            scale.set(
              withTiming(1, {
                duration: theme.motion.duration.base,
                easing: theme.motion.easing.out,
              }),
            );
          }
          onPressOut?.(e);
        }}
        onPress={(e) => {
          if (haptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onPress?.(e);
        }}
        style={[{ overflow: 'hidden' }, contentStyle]}
        {...rest}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
