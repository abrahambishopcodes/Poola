import * as Haptics from 'expo-haptics';
import { Pressable, View } from 'react-native';

import { makeStyles, useTheme } from '@/theme';

import { Text } from './text';

export type SegmentedOption<T extends string> = { value: T; label: string };

export type SegmentedControlProps<T extends string> = {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Read by screen readers as the group name. */
  label: string;
};

/**
 * 2–4 mutually exclusive choices: reminder tone, split type, list filter.
 * A tinted track; the active segment is an ink pill with a lime label.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
}: SegmentedControlProps<T>) {
  const theme = useTheme();
  const styles = useStyles();

  return (
    <View style={styles.track} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            android_ripple={selected ? undefined : { color: theme.colors.ripple, foreground: true }}
            onPress={() => {
              if (selected) return;
              Haptics.selectionAsync();
              onChange(option.value);
            }}
            style={[styles.segment, selected && styles.selected]}
          >
            <Text
              variant="labelSm"
              color={selected ? 'textOnPrimary' : 'textSoft'}
              numberOfLines={1}
              maxFontSizeMultiplier={1.4}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  track: {
    flexDirection: 'row',
    backgroundColor: t.colors.surfaceMuted,
    borderRadius: t.radius.pill,
    padding: t.space['2xs'],
    gap: t.space['2xs'],
  },
  segment: {
    flex: 1,
    // 40 visual + 4 track padding each side = 48 touch.
    minHeight: 40,
    paddingHorizontal: t.space.xs,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  selected: { backgroundColor: t.colors.primary },
}));
