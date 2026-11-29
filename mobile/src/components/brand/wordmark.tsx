import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui';
import { BRAND } from '@/constants/brand';
import { makeStyles } from '@/theme';

export type WordmarkProps = {
  /** Dev affordance only; the wordmark is not a control for users. */
  onLongPress?: () => void;
};

/**
 * "poola." in extrabold Bricolage with the lime full stop. As on the web, the
 * stop carries an ink ring so lime never sits unbounded on sky or paper.
 */
export function Wordmark({ onLongPress }: WordmarkProps) {
  const styles = useStyles();
  const mark = (
    <View style={styles.row} accessible accessibilityRole="header" accessibilityLabel={BRAND.name}>
      <Text variant="headline" style={styles.word} maxFontSizeMultiplier={1.2}>
        {BRAND.wordmark}
      </Text>
      <View style={styles.stop} />
    </View>
  );

  if (!onLongPress) return mark;
  return (
    <Pressable onLongPress={onLongPress} delayLongPress={600} hitSlop={8}>
      {mark}
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', alignItems: 'baseline', alignSelf: 'flex-start' },
  word: { fontSize: 30, lineHeight: 34, letterSpacing: -1.2, color: t.colors.textOnSky },
  stop: {
    width: 8,
    height: 8,
    marginLeft: 2,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.settled,
    borderWidth: 1.5,
    // Always ink, in both schemes, as on the web.
    borderColor: t.colors.textOnSettled,
  },
}));
