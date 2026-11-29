import type { ReactNode } from 'react';
import { View } from 'react-native';

import { makeStyles } from '@/theme';

import { Button } from './button';
import { Text } from './text';

export type EmptyStateProps = {
  /** A custom SVG from `@/components/illustrations`. Decorative only. */
  illustration: ReactNode;
  title: string;
  body: string;
  /** One forward action. Optional: some empty states have nothing to do yet. */
  action?: { label: string; onPress: () => void };
};

/**
 * Empty states on working screens: a centred illustration on its soft halo,
 * a short title, one or two lines of why, and at most one action.
 * Sits on the plain screen ground. The sky panel is for onboarding only.
 */
export function EmptyState({ illustration, title, body, action }: EmptyStateProps) {
  const styles = useStyles();
  return (
    <View style={styles.root}>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {illustration}
      </View>
      <View style={styles.copy}>
        <Text variant="title" align="center" accessibilityRole="header">
          {title}
        </Text>
        <Text variant="bodySm" color="textSoft" align="center" style={styles.body}>
          {body}
        </Text>
      </View>
      {action && <Button label={action.label} icon="add" onPress={action.onPress} />}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.space.lg,
    paddingVertical: t.space['2xl'],
  },
  copy: { alignItems: 'center', gap: t.space.xs },
  body: { maxWidth: 300 },
}));
