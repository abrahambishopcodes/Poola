import { View, type ViewProps } from 'react-native';

import { makeStyles } from '@/theme';

/**
 * The brand moment: an inset rounded panel of daytime sky (deep at night).
 * Onboarding and sign-in only, never inside the app.
 * The gradient is a native CSS gradient, so it costs no image or library.
 */
export function SkyPanel({ style, ...rest }: ViewProps) {
  const styles = useStyles();
  return <View style={[styles.panel, style]} {...rest} />;
}

const useStyles = makeStyles((t) => ({
  panel: {
    borderRadius: t.radius.xl,
    overflow: 'hidden',
    padding: t.space.xl,
    experimental_backgroundImage: `linear-gradient(180deg, ${t.colors.skyTop} 0%, ${t.colors.skyMid} 55%, ${t.colors.skyLow} 100%)`,
    backgroundColor: t.colors.skyMid,
  },
}));
