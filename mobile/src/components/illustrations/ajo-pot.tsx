import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/theme';

/**
 * Empty Ajo: a savings pot with naira coins dropping in, circled by two
 * arrows for the turns going round. Same halo, outline and doodle style as
 * every empty state.
 */
export function AjoPotIllustration({ size = 220 }: { size?: number }) {
  const { colors: c } = useTheme();
  const line = c.illoLine;
  const ink = c.textOnSettled; // detail ink on the lime fill, both schemes
  const sw = 2.5;

  return (
    <Svg width={size} height={(size * 200) / 240} viewBox="0 0 240 200" accessible={false}>
      <Circle cx={120} cy={104} r={80} fill={c.illoHalo} />
      <Ellipse cx={120} cy={171} rx={52} ry={6} fill={line} opacity={0.08} />

      {/* Turns going round */}
      <Path
        d="M56.1 127.3 A68 68 0 0 1 64.3 65 M63.8 74.4 L64.3 65 L55.6 68.7"
        stroke={line}
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Path
        d="M183.9 80.7 A68 68 0 0 1 175.7 143 M184.4 139.3 L175.7 143 L176.2 133.5"
        stroke={line}
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />

      {/* Pot */}
      <Path
        d="M90 100 C68 118 72 162 104 164 H136 C168 162 172 118 150 100 Z"
        fill={c.illoFill}
        stroke={line}
        strokeWidth={sw}
        strokeLinejoin="round"
      />
      <Path d="M86 128 Q120 140 154 128" stroke={ink} strokeWidth={2} strokeLinecap="round" fill="none" />
      <Path d="M98 108 Q92 113 91 121" stroke={ink} strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.35} />
      <Rect x={82} y={88} width={76} height={14} rx={7} fill={ink} stroke={line} strokeWidth={sw} />

      {/* Naira coin dropping in */}
      <G>
        <Circle cx={120} cy={60} r={18} fill={ink} stroke={line} strokeWidth={sw} />
        <Path
          d="M115 53 V67 M115 53 L125 67 M125 53 V67 M111 58 H129 M111 62 H129"
          stroke={c.illoFill}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </G>
      <Circle cx={152} cy={38} r={9} fill={c.illoFill} stroke={line} strokeWidth={2} />

      {/* Doodles */}
      <Path d="M100 34 L96 26 M92 44 L83 40" stroke={line} strokeWidth={sw} strokeLinecap="round" />
      <Path
        d="M36 30 Q38 39 47 41 Q38 43 36 52 Q34 43 25 41 Q34 39 36 30 Z"
        fill={c.illoFill}
        stroke={line}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <Path
        d="M192 166 C198 158 206 160 204 168 C202 176 210 178 218 170"
        stroke={line}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M204 34 Q205 39 210 40 Q205 41 204 46 Q203 41 198 40 Q203 39 204 34 Z"
        fill={line}
      />
      <Circle cx={216} cy={104} r={3} fill={c.illoAccent} />
      <Circle cx={36} cy={160} r={3.5} fill={c.illoAccent} />
    </Svg>
  );
}
