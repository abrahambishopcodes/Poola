import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { use, type ReactNode } from 'react';
import { ScrollView, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles } from '@/theme';

export type ScreenProps = Omit<ScrollViewProps, 'contentContainerStyle'> & {
  children: ReactNode;
  /** Pinned to the bottom above the system bar: the screen's primary action. */
  footer?: ReactNode;
  /** Set false for screens that manage their own list (FlatList). */
  scroll?: boolean;
};

/**
 * Screen scaffold: themed ground, 16dp gutters, bottom safe area, optional
 * sticky footer action. The top inset belongs to the header. Inside the tabs,
 * content also clears the navigation bar, which is laid over the screen.
 */
export function Screen({ children, footer, scroll = true, ...rest }: ScreenProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const tabBar = use(BottomTabBarHeightContext) ?? 0;
  const bottom = tabBar || Math.max(insets.bottom, 16);

  return (
    <View style={styles.root}>
      {scroll ? (
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, !footer && { paddingBottom: bottom + 16 }]}
          {...rest}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.root, styles.content]}>{children}</View>
      )}
      {footer ? <View style={[styles.footer, { paddingBottom: bottom }]}>{footer}</View> : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  content: {
    flexGrow: 1,
    paddingHorizontal: t.size.gutter,
    paddingTop: t.space.md,
    gap: t.space.xl,
  },
  footer: {
    paddingHorizontal: t.size.gutter,
    paddingTop: t.space.sm,
    backgroundColor: t.colors.background,
    borderTopWidth: 1,
    borderTopColor: t.colors.line,
  },
}));
