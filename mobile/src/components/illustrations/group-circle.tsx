import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

import { useTheme } from '@/theme';

/**
 * Empty Groups: three overlapping avatar discs, with a plus badge for the
 * group still to be made. Same halo, outline and doodle style as every empty state.
 */
export function GroupCircleIllustration({ size = 220 }: { size?: number }) {
  const { colors: c } = useTheme();
  const line = c.illoLine;
  const ink = c.textOnSettled; // detail ink on the lime fill, both schemes
  const sw = 2.5;

  return (
    <Svg width={size} height={(size * 200) / 240} viewBox="0 0 240 200" accessible={false}>
      <Circle cx={120} cy={104} r={80} fill={c.illoHalo} />
      <Ellipse cx={120} cy={170} rx={60} ry={6} fill={line} opacity={0.08} />

      <Person cx={74} cy={110} r={27} disc={ink} figure={c.illoFill} line={line} sw={sw} />
      <Person cx={166} cy={110} r={27} disc={c.surface} figure={line} line={line} sw={sw} />
      <Person cx={120} cy={98} r={34} disc={c.illoFill} figure={ink} line={line} sw={sw} />

      {/* Plus badge */}
      <G>
        <Circle cx={160} cy={140} r={13} fill={c.illoFill} stroke={line} strokeWidth={sw} />
        <Path d="M160 134 V146 M154 140 H166" stroke={ink} strokeWidth={2.5} strokeLinecap="round" />
      </G>

      {/* Doodles */}
      <Path
        d="M150 40 L154 30 M162 46 L172 40 M138 36 L136 26"
        stroke={line}
        strokeWidth={sw}
        strokeLinecap="round"
      />
      <Path
        d="M196 64 C204 56 212 60 208 68 C204 76 212 80 220 72"
        stroke={line}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M40 56 Q42 65 51 67 Q42 69 40 78 Q38 69 29 67 Q38 65 40 56 Z"
        fill={c.illoFill}
        stroke={line}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <Path
        d="M204 146 Q205 151 210 152 Q205 153 204 158 Q203 153 198 152 Q203 151 204 146 Z"
        fill={line}
      />
      <Circle cx={88} cy={44} r={3.5} fill={c.illoAccent} />
      <Circle cx={36} cy={142} r={3} fill={c.illoAccent} />
    </Svg>
  );
}

/** An avatar disc with a head-and-shoulders figure that stays inside it. */
function Person({
  cx,
  cy,
  r,
  disc,
  figure,
  line,
  sw,
}: {
  cx: number;
  cy: number;
  r: number;
  disc: string;
  figure: string;
  line: string;
  sw: number;
}) {
  const sx = r * 0.57;
  const sy = cy + r * 0.78;
  const shoulders = `M${cx - sx} ${sy} Q${cx} ${cy + r * 0.1} ${cx + sx} ${sy} A${r} ${r} 0 0 1 ${cx - sx} ${sy} Z`;
  return (
    <G>
      <Circle cx={cx} cy={cy} r={r} fill={disc} stroke={line} strokeWidth={sw} />
      <Circle cx={cx} cy={cy - r * 0.2} r={r * 0.3} fill={figure} />
      <Path d={shoulders} fill={figure} />
    </G>
  );
}
