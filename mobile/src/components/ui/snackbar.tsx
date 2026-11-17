import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, useTheme } from '@/theme';

import { Text } from './text';

export type SnackbarOptions = {
  /** What happened, past tense and short: "Bill added", "Reminder sent". */
  message: string;
  /** One optional action, usually Undo. */
  action?: { label: string; onPress: () => void };
  /** Milliseconds. Defaults to 4s, or 6s when there is an action. */
  duration?: number;
};

type SnackbarApi = {
  show: (options: SnackbarOptions) => void;
  hide: () => void;
};

const SnackbarContext = createContext<SnackbarApi | null>(null);
const OffsetContext = createContext<(height: number) => void>(() => {});

type Item = SnackbarOptions & { id: number };

/**
 * Mount once near the root. One snackbar at a time; a new one replaces the
 * current one. Sits above the bottom safe area and any navigation bar.
 */
export function SnackbarProvider({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [item, setItem] = useState<Item | null>(null);
  const [offset, setOffset] = useState(0);
  const nextId = useRef(0);

  const hide = useCallback(() => setItem(null), []);
  const show = useCallback((options: SnackbarOptions) => {
    nextId.current += 1;
    setItem({ ...options, id: nextId.current });
    AccessibilityInfo.announceForAccessibility(options.message);
  }, []);

  useEffect(() => {
    if (!item) return;
    const ms = item.duration ?? (item.action ? 6000 : 4000);
    const timer = setTimeout(hide, ms);
    return () => clearTimeout(timer);
  }, [item, hide]);

  const api = useMemo(() => ({ show, hide }), [show, hide]);
  const bottom = offset > 0 ? offset + theme.space.xs : Math.max(insets.bottom, theme.space.md) + theme.space.xs;

  return (
    <SnackbarContext.Provider value={api}>
      <OffsetContext.Provider value={setOffset}>
        <View style={styles.root}>
          {children}
          <View style={[styles.host, { bottom }]} pointerEvents="box-none">
            {item ? (
              <Animated.View
                key={item.id}
                entering={FadeInDown.duration(theme.motion.duration.base)}
                exiting={FadeOutDown.duration(theme.motion.duration.fast)}
                style={styles.bar}
                accessibilityLiveRegion="polite"
              >
                <Text variant="bodySm" color="textOnInverse" style={styles.message}>
                  {item.message}
                </Text>
                {item.action ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={item.action.label}
                    hitSlop={8}
                    style={styles.action}
                    onPress={() => {
                      item.action?.onPress();
                      hide();
                    }}
                  >
                    <Text variant="label" color="actionOnInverse">
                      {item.action.label}
                    </Text>
                  </Pressable>
                ) : null}
              </Animated.View>
            ) : null}
          </View>
        </View>
      </OffsetContext.Provider>
    </SnackbarContext.Provider>
  );
}

/**
 *   const snackbar = useSnackbar();
 *   snackbar.show({ message: 'Bill deleted', action: { label: 'Undo', onPress: restore } });
 */
export function useSnackbar(): SnackbarApi {
  const api = useContext(SnackbarContext);
  if (!api) throw new Error('useSnackbar must be used inside <SnackbarProvider>.');
  return api;
}

/**
 * Lift snackbars above a bar pinned to the bottom (the navigation bar).
 * Pass the bar's full height including the bottom inset; 0 when unmounted.
 */
export function useSnackbarOffset(height: number) {
  const setOffset = useContext(OffsetContext);
  useEffect(() => {
    setOffset(height);
    return () => setOffset(0);
  }, [height, setOffset]);
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1 },
  host: { position: 'absolute', left: t.size.gutter, right: t.size.gutter, alignItems: 'center' },
  bar: {
    width: '100%',
    maxWidth: 560,
    minHeight: t.size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.sm,
    paddingLeft: t.space.md,
    paddingRight: t.space.xs,
    paddingVertical: t.space.xs,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inverse,
    boxShadow: t.shadow.floating,
  },
  message: { flex: 1, paddingVertical: t.space['2xs'] },
  action: {
    minHeight: 40,
    paddingHorizontal: t.space.sm,
    justifyContent: 'center',
    borderRadius: t.radius.pill,
  },
}));
