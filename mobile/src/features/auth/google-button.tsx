import { Image } from 'expo-image';
import { ActivityIndicator, View, type PressableProps } from 'react-native';

import { PressableScale, Text } from '@/components/ui';
import { makeStyles, useTheme } from '@/theme';

export type GoogleButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  loading?: boolean;
};

const LABEL = 'Continue with Google';

/**
 * Google's sign-in button: the full-colour G on a white pill with a grey ring
 * (Google's "light" theme), in our pill shape and button height. The logo and
 * label are Google's and must not be recoloured.
 */
export function GoogleButton({ loading = false, disabled, ...rest }: GoogleButtonProps) {
  const theme = useTheme();
  const styles = useStyles();
  const inactive = disabled || loading;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={LABEL}
      accessibilityState={{ disabled: !!inactive, busy: loading }}
      disabled={inactive}
      style={[styles.block, inactive && !loading && styles.inactive]}
      contentStyle={styles.base}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={theme.colors.text} />
      ) : (
        <View style={styles.inner}>
          <Image
            source={require('@/assets/images/google-g.png')}
            style={styles.logo}
            contentFit="contain"
            accessibilityIgnoresInvertColors
          />
          <Text variant="label" style={styles.label} numberOfLines={1}>
            {LABEL}
          </Text>
        </View>
      )}
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  block: { alignSelf: 'stretch' },
  inactive: { opacity: 0.45 },
  base: {
    minHeight: t.size.buttonMd,
    paddingHorizontal: t.space.xl,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    // Google light theme: white fill, #747775 ring, #1F1F1F label.
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#747775',
  },
  inner: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
  logo: { width: 20, height: 20 },
  label: { color: '#1f1f1f' },
}));
