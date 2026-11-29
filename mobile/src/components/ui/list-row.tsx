import type { ReactNode } from 'react';
import { View, type PressableProps } from 'react-native';

import { makeStyles } from '@/theme';

import { Icon } from './icon';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

export type ListRowProps = Omit<PressableProps, 'style' | 'children'> & {
  title: string;
  subtitle?: string;
  /** Avatar or icon. */
  leading?: ReactNode;
  /** Amount, pill, switch, or a stack of them. */
  trailing?: ReactNode;
  /** Show a chevron when the row opens a detail screen. */
  chevron?: boolean;
};

/**
 * The workhorse: people, bills, groups, settings. 64dp, two lines, flat.
 * Rows sit inside a grouped Card and are separated by inset hairlines, not boxes.
 * Tappable when onPress is set.
 */
export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  chevron = false,
  onPress,
  accessible = true,
  accessibilityLabel,
  ...rest
}: ListRowProps) {
  const styles = useStyles();
  const content = (
    <>
      {leading}
      <View style={styles.text}>
        <Text variant="titleSm" numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="bodySm" color="textMute" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
      {chevron ? <Icon name="chevron" color="textMute" /> : null}
    </>
  );

  if (!onPress) {
    return (
      <View style={styles.row} accessible={accessible} accessibilityLabel={accessibilityLabel}>
        {content}
      </View>
    );
  }

  return (
    <PressableScale
      scale={false}
      accessible={accessible}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      contentStyle={styles.row}
      {...rest}
    >
      {content}
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    minHeight: t.size.row,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.sm,
    paddingHorizontal: t.space.md,
    paddingVertical: t.space.sm,
  },
  text: { flex: 1, minWidth: 0, gap: t.space['3xs'] },
  trailing: { alignItems: 'flex-end', gap: t.space['2xs'] },
}));
