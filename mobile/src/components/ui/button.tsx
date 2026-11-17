import { ActivityIndicator, View, type PressableProps } from 'react-native';

import { makeStyles, useTheme, type Theme } from '@/theme';

import { Icon, type IconName } from './icon';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'destructive';

export type ButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  label: string;
  variant?: ButtonVariant;
  size?: 'md' | 'sm';
  /** Leading icon. */
  icon?: IconName;
  /** Trailing arrow, as on the web primary CTA. Primary only, forward actions only. */
  arrow?: boolean;
  loading?: boolean;
  /** Stretch to the container width (bottom-of-screen actions). */
  block?: boolean;
  haptic?: boolean;
};

/**
 * Buttons are round and confident. One primary per screen.
 * - primary: ink fill, lime label (lime fill, ink label in dark). The main action.
 * - secondary: tonal fill. Supporting actions.
 * - outline: hairline ring. Alternatives beside a primary.
 * - ghost: label only. Low-stakes actions in toolbars and rows.
 * - danger: error-coloured ring. Starts a destructive action (opens a confirmation).
 * - destructive: error fill. The confirming button inside that confirmation.
 */
export function Button({
  label,
  variant = 'primary',
  size = 'md',
  icon,
  arrow = false,
  loading = false,
  disabled,
  block = false,
  haptic,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const styles = useStyles();
  const fg = foreground(theme, variant);
  const inactive = disabled || loading;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!inactive, busy: loading }}
      disabled={inactive}
      hitSlop={size === 'sm' ? 4 : undefined}
      haptic={haptic ?? variant === 'primary'}
      rippleColor={variant === 'primary' ? theme.colors.rippleOnPrimary : theme.colors.ripple}
      style={[
        block && styles.block,
        variant === 'primary' && !inactive && { boxShadow: theme.shadow.button },
        inactive && styles.inactive,
      ]}
      contentStyle={[styles.base, styles[size], styles[variant]]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={theme.colors[fg]} />
      ) : (
        <View style={styles.inner}>
          {icon && <Icon name={icon} size={theme.size.iconSm} color={fg} />}
          <Text variant={size === 'sm' ? 'labelSm' : 'label'} color={fg} numberOfLines={1}>
            {label}
          </Text>
          {arrow && variant === 'primary' && (
            <Icon name="arrow" size={theme.size.iconSm} color={fg} />
          )}
        </View>
      )}
    </PressableScale>
  );
}

function foreground(theme: Theme, variant: ButtonVariant) {
  if (variant === 'primary') return 'textOnPrimary' as const;
  if (variant === 'danger') return 'error' as const;
  if (variant === 'destructive') return 'textOnError' as const;
  return 'text' as const;
}

const useStyles = makeStyles((t) => ({
  block: { alignSelf: 'stretch' },
  inactive: { opacity: 0.45 },
  base: {
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.xs,
  },
  md: { minHeight: t.size.buttonMd, paddingHorizontal: t.space.xl },
  // Visually 40 tall; the hit area still reaches 48.
  sm: { minHeight: t.size.buttonSm, paddingHorizontal: t.space.md },
  primary: { backgroundColor: t.colors.primary },
  secondary: { backgroundColor: t.colors.surfaceMuted },
  outline: { borderWidth: 1, borderColor: t.colors.lineStrong },
  ghost: { paddingHorizontal: t.space.sm },
  danger: { borderWidth: 1, borderColor: t.colors.error },
  destructive: { backgroundColor: t.colors.error },
}));
