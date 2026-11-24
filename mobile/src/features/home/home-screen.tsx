import { router, Stack } from 'expo-router';
import { View } from 'react-native';

import { Button, Screen, SkyPanel, Text } from '@/components/ui';
import { BRAND } from '@/constants/brand';
import { makeStyles } from '@/theme';

/**
 * Placeholder main screen. Stands in for the real Home (bills, ajo, who owes you,
 * groups) until it is designed. Reached from the welcome screen's buttons,
 * which act as a pretend sign-in for now.
 */
export function HomeScreen() {
  const styles = useStyles();

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Home', headerBackVisible: false, gestureEnabled: false }} />

      <SkyPanel style={styles.empty}>
        <Text variant="headline" color="textOnSky" accessibilityRole="header">
          No bills yet.
        </Text>
        <Text variant="bodySm" color="textOnSky">
          Add a bill to split it with friends or a group, and {BRAND.name} keeps track of who owes you.
        </Text>
      </SkyPanel>

      <Text variant="bodySm" color="textMute">
        This is a placeholder for the main screen.
      </Text>

      <View style={styles.actions}>
        {__DEV__ ? (
          <Button label="Open design system" variant="secondary" onPress={() => router.push('/design-system')} />
        ) : null}
        <Button label="Sign out" variant="outline" onPress={() => router.replace('/')} />
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  empty: { minHeight: 220, justifyContent: 'flex-end', gap: t.space.xs },
  actions: { alignItems: 'flex-start', gap: t.space.sm },
}));
