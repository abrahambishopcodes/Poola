import { router, Stack } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Wordmark } from '@/components/brand/wordmark';
import { SharedCoinIllustration } from '@/components/illustrations/shared-coin';
import { Button, Text } from '@/components/ui';
import { BRAND } from '@/constants/brand';
import { makeStyles } from '@/theme';

import type { AuthMode } from './auth-flow';
import { GoogleButton } from './google-button';

/**
 * The first screen anyone sees, on the plain app ground: wordmark, one
 * illustration in the empty-state style, a headline, and three ways in at the
 * thumb. Sign up and Log in both start with a WhatsApp number; a mismatch
 * (logging in with a new number, signing up with a known one) never blocks.
 */
export function WelcomeScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  const start = (mode: AuthMode) => router.push({ pathname: '/auth/phone', params: { mode } });

  return (
    <View style={[styles.root, { paddingTop: insets.top + 16, paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <Wordmark onLongPress={__DEV__ ? () => router.push('/design-system') : undefined} />

      <View style={styles.hero}>
        <SharedCoinIllustration />
      </View>

      <View style={styles.copy}>
        <Text variant="display" accessibilityRole="header">
          Shared money, sorted.
        </Text>
        <Text variant="body" color="textSoft" style={styles.sub}>
          Expenses, groups and ajo in one place, so everyone knows where they stand.
        </Text>
      </View>

      <View style={styles.actions}>
        <Button label="Sign up" arrow block onPress={() => start('signup')} />
        <Button label="Log in" variant="secondary" block onPress={() => start('login')} />
        <View style={styles.divider} accessible={false}>
          <View style={styles.rule} />
          <Text variant="caption" color="textMute">
            or
          </Text>
          <View style={styles.rule} />
        </View>
        {/* Placeholder: native Google sign-in comes later; a new Google account still verifies a number. */}
        <GoogleButton onPress={() => start('google')} />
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
    paddingHorizontal: t.size.gutter,
  },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 180 },
  copy: { gap: t.space.xs },
  sub: { maxWidth: 340 },
  actions: { paddingTop: t.space.xl, gap: t.space.sm },
  divider: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
  rule: { flex: 1, height: 1, backgroundColor: t.colors.line },
  legal: { marginTop: t.space['2xs'], paddingHorizontal: t.space.md },
}));
