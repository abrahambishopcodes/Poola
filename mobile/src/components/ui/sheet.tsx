import { BottomSheet } from '@expo/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, useTheme } from '@/theme';

import { Text } from './text';

export type SheetProps = {
  open: boolean;
  onClose: () => void;
  /** Short title naming the task: "Split type", "Pick a date". */
  title?: string;
  /** One line under the title, when the task needs it. */
  description?: string;
  children?: ReactNode;
  /** Pinned under the content: the sheet's action(s). */
  footer?: ReactNode;
  /** 'auto' sizes to content (default). Keep lists short; long lists get their own screen, since content taller than a 'half' sheet loses taps on Android. */
  size?: 'auto' | 'half' | 'full';
};

/**
 * A focused sub-task that slides up from the bottom: pick a split type, choose
 * people, set a date. Native on each platform (Material bottom sheet on
 * Android, system sheet on iOS), so drag-to-dismiss, the Back gesture and
 * screen readers work as people expect. Use a Dialog instead when the user
 * must decide before anything else can happen.
 */
export function Sheet({ open, onClose, title, description, children, footer, size = 'auto' }: SheetProps) {
  const theme = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  return (
    <BottomSheet
      isPresented={open}
      onDismiss={onClose}
      snapPoints={size === 'auto' ? undefined : [size]}
      containerColor={theme.colors.surfaceRaised}
      scrimColor={theme.colors.scrim}
      contentPadding={0}
    >
      <View style={[styles.body, { paddingBottom: Math.max(insets.bottom, theme.space.md) + theme.space.xs }]}>
        {title || description ? (
          <View style={styles.header}>
            {title ? (
              <Text variant="title" accessibilityRole="header">
                {title}
              </Text>
            ) : null}
            {description ? (
              <Text variant="bodySm" color="textSoft">
                {description}
              </Text>
            ) : null}
          </View>
        ) : null}
        {children}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </BottomSheet>
  );
}

const useStyles = makeStyles((t) => ({
  body: {
    paddingHorizontal: t.size.gutter,
    paddingTop: t.space.xs,
    gap: t.space.lg,
    backgroundColor: t.colors.surfaceRaised,
  },
  header: { gap: t.space['2xs'] },
  footer: { gap: t.space.sm },
}));
