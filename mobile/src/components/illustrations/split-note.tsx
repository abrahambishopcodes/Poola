import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

import { useTheme } from '@/theme';

/**
 * Empty Expenses: a banknote torn into two halves, with a naira coin dropping
 * in. Halo, outline ink, lime fill and small doodles, like every empty state.
 */
export function SplitNoteIllustration({ size = 220 }: { size?: number }) {
  const { colors: c } = useTheme();
  const line = c.illoLine;
  const ink = c.textOnSettled; // detail ink on the lime fill, both schemes
  const sw = 2.5;

  return (
    <Svg width={size} height={(size * 200) / 240} viewBox="0 0 240 200" accessible={false}>
      <Circle cx={120} cy={104} r={80} fill={c.illoHalo} />
      <Ellipse cx={120} cy={170} rx={56} ry={6} fill={line} opacity={0.08} />

      {/* Left half */}
      <G transform="translate(-8 6) rotate(-9 84 107)">
        <Path
          d="M66 72 H112 L106 82 L112 92 L106 102 L112 112 L106 122 L112 132 L106 142 H66 Q56 142 56 132 V82 Q56 72 66 72 Z"
          fill={c.illoFill}
          stroke={line}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
        <Circle cx={82} cy={107} r={14} fill="none" stroke={ink} strokeWidth={2} />
        <Path d="M66 84 H74 M66 130 H90" stroke={ink} strokeWidth={2} strokeLinecap="round" />
      </G>

      {/* Right half */}
      <G transform="translate(8 -2) rotate(9 156 107)">
        <Path
          d="M128 72 H174 Q184 72 184 82 V132 Q184 142 174 142 H134 L128 132 L134 122 L128 112 L134 102 L128 92 L134 82 L128 72 Z"
          fill={c.illoFill}
          stroke={line}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
        <Path d="M146 98 H172 M146 108 H166 M146 118 H170" stroke={ink} strokeWidth={2} strokeLinecap="round" />
        <Circle cx={172} cy={132} r={3} fill={ink} />
      </G>

      {/* Naira coin */}
      <G>
        <Circle cx={182} cy={56} r={21} fill={ink} stroke={line} strokeWidth={sw} />
        <Circle cx={182} cy={56} r={15} fill="none" stroke={c.illoFill} strokeWidth={1.5} opacity={0.5} />
        <Path
          d="M176 48 V64 M176 48 L188 64 M188 48 V64 M171 54 H193 M171 59 H193"
          stroke={c.illoFill}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </G>

      {/* Motion marks and doodles */}
      <Path
        d="M208 30 L214 22 M212 42 L222 38 M198 24 L200 15"
        stroke={line}
        strokeWidth={sw}
        strokeLinecap="round"
      />
      <Path
        d="M26 70 C30 58 38 56 38 66 C38 76 46 74 50 62 M44 82 C38 86 34 92 36 98"
        stroke={line}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M46 142 Q48 151 57 153 Q48 155 46 164 Q44 155 35 153 Q44 151 46 142 Z"
        fill={c.illoFill}
        stroke={line}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <Path
        d="M206 140 Q207 145 212 146 Q207 147 206 152 Q205 147 200 146 Q205 145 206 140 Z"
        fill={line}
      />
      <Circle cx={64} cy={40} r={3.5} fill={c.illoAccent} />
      <Circle cx={214} cy={110} r={3} fill={c.illoAccent} />
    </Svg>
  );
}
