import { formatNaira, speakNaira, type NairaOptions } from '@/lib/naira';

import { Text, type TextProps } from './text';

export type AmountProps = Omit<TextProps, 'children' | 'variant'> &
  NairaOptions & {
    /** Integer kobo. */
    kobo: number;
    size?: 'hero' | 'lg' | 'md' | 'sm';
  };

const variantFor = {
  hero: 'amountHero',
  lg: 'amountLg',
  md: 'amount',
  sm: 'amountSm',
} as const;

/**
 * Every amount on screen. Tabular figures and the ₦ sign, always.
 * Hero and lg use the display face; inline sizes use Geist semibold.
 * Never mono. Screen readers hear "12,500 naira".
 */
export function Amount({ kobo, size = 'md', sign, alwaysKobo, ...rest }: AmountProps) {
  return (
    <Text
      variant={variantFor[size]}
      accessibilityLabel={speakNaira(kobo)}
      numberOfLines={1}
      {...rest}
    >
      {formatNaira(kobo, { sign, alwaysKobo })}
    </Text>
  );
}
