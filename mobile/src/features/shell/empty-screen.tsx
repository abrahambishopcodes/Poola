import { Screen, SkyPanel, Text } from '@/components/ui';
import { makeStyles } from '@/theme';

/** Placeholder empty state for a destination until its real screen is designed. */
export function EmptyScreen({ title, body }: { title: string; body: string }) {
  const styles = useStyles();
  return (
    <Screen>
      <SkyPanel style={styles.panel}>
        <Text variant="headline" color="textOnSky" accessibilityRole="header">
          {title}
        </Text>
        <Text variant="bodySm" color="textOnSky">
          {body}
        </Text>
      </SkyPanel>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  panel: { minHeight: 220, justifyContent: 'flex-end', gap: t.space.xs },
}));
