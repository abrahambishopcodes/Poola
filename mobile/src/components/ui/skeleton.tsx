import { useEffect, type ReactNode } from 'react';
import { View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { makeStyles, useTheme } from '@/theme';

export type SkeletonProps = {
  width?: DimensionValue;
  height?: number;
  /** 'pill' for chips and avatars, 'md' for rows and fields, 'sm' for text lines. */
  shape?: 'sm' | 'md' | 'pill';
  style?: StyleProp<ViewStyle>;
};

/**
 * A placeholder block in the shape of the content that is loading. A slow
 * opacity pulse (no shimmer sweep: cheaper on low-end phones); static under
 * Reduce Motion. Hidden from screen readers; wrap a loading region in
 * SkeletonGroup so it is announced once as "Loading".
 */
export function Skeleton({ width = '100%', height = 14, shape = 'sm', style }: SkeletonProps) {
  const theme = useTheme();
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) return;
    opacity.set(withRepeat(withTiming(0.45, { duration: 900, easing: theme.motion.easing.inOut }), -1, true));
    return () => cancelAnimation(opacity);
  }, [reduceMotion, opacity, theme]);

  const animated = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  const radius = shape === 'pill' ? theme.radius.pill : shape === 'md' ? theme.radius.md : theme.radius.xs;

  return (
    <Animated.View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.block, { width, height, borderRadius: radius }, animated, style]}
    />
  );
}

export type SkeletonGroupProps = {
  children: ReactNode;
  /** What is loading, for screen readers: "Loading bills". */
  label?: string;
  style?: StyleProp<ViewStyle>;
};

/** Wraps skeletons so assistive tech hears one "Loading…" instead of nothing. */
export function SkeletonGroup({ children, label = 'Loading', style }: SkeletonGroupProps) {
  return (
    <View accessible accessibilityLabel={label} accessibilityState={{ busy: true }} style={style}>
      {children}
    </View>
  );
}

/** Placeholder for a ListRow: avatar, two text lines, an amount. */
export function SkeletonRow() {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Skeleton width={40} height={40} shape="pill" />
      <View style={styles.lines}>
        <Skeleton width="58%" height={14} />
        <Skeleton width="36%" height={12} />
      </View>
      <Skeleton width={56} height={14} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  block: { backgroundColor: t.colors.skeleton },
  row: {
    minHeight: t.size.row,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.sm,
    paddingHorizontal: t.space.md,
    paddingVertical: t.space.sm,
  },
  lines: { flex: 1, gap: t.space.xs },
}));
