import { View } from 'react-native';

import { makeStyles } from '@/theme';

import { Text } from './text';

export type AvatarProps = {
  name: string;
  size?: 'md' | 'sm';
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

/**
 * Initials on a tonal disc. No photos: Poola works from phone contacts and
 * names, and people never need a picture to be owed or to owe.
 */
export function Avatar({ name, size = 'md' }: AvatarProps) {
  const styles = useStyles();
  return (
    <View style={[styles.base, styles[size]]} accessibilityElementsHidden importantForAccessibility="no">
      <Text variant={size === 'md' ? 'labelSm' : 'caption'} color="textSoft" maxFontSizeMultiplier={1.2}>
        {initials(name)}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  base: {
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  md: { width: t.size.avatarMd, height: t.size.avatarMd },
  sm: { width: t.size.avatarSm, height: t.size.avatarSm },
}));
