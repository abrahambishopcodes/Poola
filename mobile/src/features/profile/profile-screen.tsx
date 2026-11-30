import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';
import { makeStyles } from '@/theme';

/** Placeholder until the real screen is designed. */
export function ProfileScreen() {
  const styles = useStyles();
  return (
    <Screen>
      <Text variant="bodySm" color="textMute">
        Your profile will be here.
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
  actions: { alignItems: 'flex-start', gap: t.space.sm },
}));
