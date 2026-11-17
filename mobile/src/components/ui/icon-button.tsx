import type { PressableProps } from 'react-native';

import { makeStyles, useTheme } from '@/theme';

import { Icon, type IconName } from './icon';
import { PressableScale } from './pressable-scale';

export type IconButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  icon: IconName;
  /** Required: icon-only controls must say what they do. */
  label: string;
  variant?: 'plain' | 'tonal';
};

/** 48×48 round icon control for app bars, rows and sheets. */
export function IconButton({ icon, label, variant = 'plain', disabled, ...rest }: IconButtonProps) {
  const theme = useTheme();
  const styles = useStyles();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      style={disabled && styles.disabled}
      contentStyle={[styles.base, variant === 'tonal' && styles.tonal]}
      {...rest}
    >
      <Icon name={icon} size={theme.size.icon} color="text" />
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  base: {
    width: t.size.touch,
    height: t.size.touch,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tonal: { backgroundColor: t.colors.surfaceMuted },
  disabled: { opacity: 0.45 },
}));
