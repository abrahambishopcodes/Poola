import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/theme';

export type NavIconName = 'expenses' | 'groups' | 'ajo' | 'profile';

export type NavIconProps = {
  name: NavIconName;
  /** The active destination: heavier line and a soft tint inside the shape. */
  selected?: boolean;
  size?: number;
};

/**
 * The four destination glyphs. Drawn rather than taken from the icon map
 * because the selected state is duotone, which Material Symbols on Android
 * can't do. Same 24dp grid and round line as the rest of the icons.
 */
export function NavIcon({ name, selected = false, size = 24 }: NavIconProps) {
  const theme = useTheme();
  const color = selected ? theme.colors.text : theme.colors.textMute;
  const tint = { fill: color, fillOpacity: selected ? 0.18 : 0 };

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={selected ? 2 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === 'expenses' ? (
        <>
          <Rect x={2.5} y={5.75} width={19} height={12.5} rx={3.25} {...tint} />
          <Circle cx={12} cy={12} r={2.75} />
          <Path d="M6.25 12h.01M17.75 12h.01" strokeWidth={2.25} />
        </>
      ) : null}
      {name === 'groups' ? (
        <>
          <Circle cx={9} cy={8} r={3.5} {...tint} />
          <Path d="M2.5 19.5c.35-3.35 3-5.25 6.5-5.25s6.15 1.9 6.5 5.25Z" {...tint} />
          <Path d="M15.75 4.9a3.5 3.5 0 0 1 0 6.2M18 14.6c2 .75 3.25 2.5 3.5 4.9" />
        </>
      ) : null}
      {name === 'ajo' ? (
        <>
          <Circle cx={12} cy={12} r={2.75} {...tint} />
          <Path d="M3.75 11.25A8.3 8.3 0 0 1 18 6.2l2.25 2.3M20.25 4v4.5h-4.5" />
          <Path d="M20.25 12.75A8.3 8.3 0 0 1 6 17.8l-2.25-2.3M3.75 20v-4.5h4.5" />
        </>
      ) : null}
      {name === 'profile' ? (
        <>
          <Circle cx={12} cy={12} r={9.25} />
          <Circle cx={12} cy={9.75} r={3} {...tint} />
          <Path d="M5.9 18.9c.9-2.6 3.2-4.15 6.1-4.15s5.2 1.55 6.1 4.15A9.25 9.25 0 0 1 12 21.25a9.25 9.25 0 0 1-6.1-2.35Z" {...tint} />
        </>
      ) : null}
    </Svg>
  );
}
