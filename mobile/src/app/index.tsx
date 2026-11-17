import { router, Stack } from 'expo-router';
import { View } from 'react-native';

import { Button, Screen, SkyPanel, Text } from '@/components/ui';
import { makeStyles } from '@/theme';

/** Placeholder home until the first real screens land. */
export default function Index() {
  const styles = useStyles();
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Poola' }} />
      <SkyPanel style={styles.panel}>
        <Text variant="display" color="textOnSky">
          Never chase money again.
        </Text>
        <Text variant="body" color="textOnSky">
          Poola reminds them, nicely.
        </Text>
      </SkyPanel>
      {__DEV__ ? (
        <View style={styles.actions}>
          <Button label="Open design system" arrow onPress={() => router.push('/design-system')} />
        </View>
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  panel: { minHeight: 280, justifyContent: 'flex-end', gap: t.space.xs },
  actions: { alignItems: 'flex-start' },
}));
