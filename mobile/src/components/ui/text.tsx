import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { useTheme, type ColorRoles, type TypeVariant } from '@/theme';

type TextColor = Extract<
  keyof ColorRoles,
  | 'text'
  | 'textSoft'
  | 'textMute'
  | 'textOnPrimary'
  | 'textOnSettled'
  | 'textOnSky'
  | 'textOnInverse'
  | 'textOnError'
  | 'actionOnInverse'
  | 'due'
  | 'error'
>;

export type TextProps = RNTextProps & {
  variant?: TypeVariant;
  color?: TextColor;
  align?: 'left' | 'center' | 'right';
};

/**
 * The only way type reaches the screen. Pick a role, never a size.
 * Follows the system font size; display roles cap their scaling.
 */
export function Text({
  variant = 'body',
  color = 'text',
  align,
  style,
  maxFontSizeMultiplier,
  ...rest
}: TextProps) {
  const theme = useTheme();
  const { maxFontSizeMultiplier: roleCap, ...role } = theme.type[variant] as (typeof theme.type)[TypeVariant] & {
    maxFontSizeMultiplier?: number;
  };

  return (
    <RNText
      maxFontSizeMultiplier={maxFontSizeMultiplier ?? roleCap}
      style={[role, { color: theme.colors[color] }, align && { textAlign: align }, style]}
      {...rest}
    />
  );
}
