import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

import { useTheme } from '@/theme';

/**
 * Welcome: three people around one naira coin, each linked to it by a dashed
 * line. The shared-money idea in one picture. Same halo, outline and doodle
 * style as the empty states, so the first screen looks like the app it opens.
 */
export function SharedCoinIllustration({ size = 260 }: { size?: number }) {
  const { colors: c } = useTheme();
  const line = c.illoLine;
  const ink = c.textOnSettled; // detail ink on the lime fill, both schemes
  const sw = 2.5;

  return (
    <Svg width={size} height={(size * 220) / 280} viewBox="0 0 280 220" accessible={false}>
      <Circle cx={140} cy={112} r={96} fill={c.illoHalo} />
      <Ellipse cx={140} cy={196} rx={70} ry={6} fill={line} opacity={0.08} />

      {/* Dashed links from each person to the coin */}
      <Path
        d="M88 150 Q104 140 112 128 M192 150 Q176 140 168 128 M140 62 L140 78"
        stroke={line}
        strokeWidth={2}
        strokeDasharray="4 6"
        strokeLinecap="round"
        fill="none"
      />

      {/* The coin */}
      <G>
        <Circle cx={140} cy={114} r={36} fill={c.illoFill} stroke={line} strokeWidth={sw} />
        <Circle cx={140} cy={114} r={27} fill="none" stroke={ink} strokeWidth={1.75} opacity={0.5} />
        {/* ₦: an N with two bars */}
        <Path
          d="M129 128 V100 L151 128 V100 M124 110 H156 M124 118 H156"
          stroke={ink}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </G>

      <Person cx={140} cy={36} r={22} disc={c.surface} figure={line} line={line} sw={sw} />
      <Person cx={72} cy={162} r={24} disc={ink} figure={c.illoFill} line={line} sw={sw} />
      <Person cx={208} cy={162} r={24} disc={c.illoFill} figure={ink} line={line} sw={sw} />

      {/* Doodles */}
      <Path
        d="M206 70 L214 62 M212 80 L224 78 M196 62 L198 50"
        stroke={line}
        strokeWidth={sw}
        strokeLinecap="round"
      />
      <Path
        d="M34 84 C42 76 50 80 46 88 C42 96 50 100 58 92"
        stroke={line}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M78 44 Q80 53 89 55 Q80 57 78 66 Q76 57 67 55 Q76 53 78 44 Z"
        fill={c.illoFill}
        stroke={line}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <Path
        d="M244 120 Q245 125 250 126 Q245 127 244 132 Q243 127 238 126 Q243 125 244 120 Z"
        fill={line}
      />
      <Circle cx={108} cy={70} r={3.5} fill={c.illoAccent} />
      <Circle cx={236} cy={184} r={3} fill={c.illoAccent} />
      <Circle cx={30} cy={136} r={3} fill={c.illoAccent} />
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
