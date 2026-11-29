import { Image } from 'expo-image';
import { router, Stack } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Wordmark } from '@/components/brand/wordmark';
import { Button, SkyPanel, Text } from '@/components/ui';
import { BRAND } from '@/constants/brand';
import { makeStyles } from '@/theme';

import { GoogleButton } from './google-button';

/**
 * The first screen anyone sees. One job: get the user into the app.
 * Sky panel on top (the brand moment), two ways in at the thumb.
 * New and returning users start the same way, so there is no separate
 * "sign up" and "log in".
 */
export function WelcomeScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  // Placeholder sign-in: both buttons go straight to the main screen until the
  // phone and Google flows are built. `replace` so Back can't return here.
  const continueToApp = () => router.replace('/expenses');

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <SkyPanel style={styles.sky}>
        <Image
          source={require('@/assets/images/clouds.webp')}
          style={styles.clouds}
          contentFit="cover"
          contentPosition="bottom"
          accessible={false}
        />
        <Wordmark onLongPress={__DEV__ ? () => router.push('/design-system') : undefined} />
        <View style={styles.copy}>
          <Text variant="display" color="textOnSky" accessibilityRole="header">
            Split bills with anyone.
          </Text>
          <Text variant="body" color="textOnSky" style={styles.sub}>
            Split in seconds with friends or a whole group, and always know who owes you. Only you need the app.
          </Text>
        </View>
      </SkyPanel>

      <View style={styles.actions}>
        <Button label="Continue with phone number" icon="phone" block onPress={continueToApp} />
        <GoogleButton onPress={continueToApp} />
        <Text variant="caption" color="textMute" align="center" style={styles.legal}>
          By continuing, you agree to {BRAND.name}&apos;s Terms and Privacy Policy.
        </Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: {
    flex: 1,
    backgroundColor: t.colors.background,
    paddingHorizontal: t.space.xs,
  },
  sky: {
    flex: 1,
    justifyContent: 'space-between',
    padding: t.space.lg,
  },
  clouds: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '62%',
  },
  copy: { gap: t.space.xs },
  sub: { maxWidth: 320 },
  actions: {
    paddingHorizontal: t.space.xs,
    paddingTop: t.space.xl,
    gap: t.space.sm,
  },
  legal: { marginTop: t.space['2xs'], paddingHorizontal: t.space.md },
}));
