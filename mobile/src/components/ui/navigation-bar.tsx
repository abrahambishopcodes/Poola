import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, useTheme } from '@/theme';

import { Icon, type IconName } from './icon';
import { useSnackbarOffset } from './snackbar';
import { Text } from './text';

export type NavigationItem<K extends string = string> = {
  key: K;
  label: string;
  icon: IconName;
  /** Small count on the icon (e.g. unsettled bills). Hidden at 0. */
  badge?: number;
};

export type NavigationBarProps<K extends string> = {
  items: readonly NavigationItem<K>[];
  active: K;
  onSelect: (key: K) => void;
  /** Pin to the screen bottom and add the safe-area inset (the app shell). Off in previews. */
  pinned?: boolean;
};

/** Visual height of the bar without the bottom inset. */
export const NAVIGATION_BAR_HEIGHT = 68;

/**
 * Bottom navigation for 3 to 5 top-level destinations (never actions).
 * Material navigation bar structure with the Poola mark: the active
 * destination's icon sits in an ink pill with a lime icon, the same language
 * as the segmented control. Labels always show, so icons never have to
 * explain themselves. Plug into Expo Router's Tabs through `tabBar` when the
 * app shell is built.
 */
export function NavigationBar<K extends string>({ items, active, onSelect, pinned = true }: NavigationBarProps<K>) {
  const theme = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const bottomInset = pinned ? insets.bottom : 0;
  useSnackbarOffset(pinned ? NAVIGATION_BAR_HEIGHT + bottomInset : 0);

  return (
    <View style={[styles.bar, { paddingBottom: bottomInset }]} accessibilityRole="tablist">
      {items.map((item) => {
        const selected = item.key === active;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={item.badge ? `${item.label}, ${item.badge} new` : item.label}
            android_ripple={{ color: theme.colors.ripple, borderless: true, radius: 36 }}
            onPress={() => {
              if (!selected) onSelect(item.key);
            }}
            style={styles.item}
          >
            <View style={[styles.indicator, selected && styles.indicatorActive]}>
              <Icon name={item.icon} size={theme.size.iconSm} color={selected ? 'textOnPrimary' : 'textSoft'} />
              {item.badge ? (
                <View style={styles.badge}>
                  <Text variant="caption" color="textOnPrimary" maxFontSizeMultiplier={1.2} style={styles.badgeText}>
                    {item.badge > 99 ? '99+' : item.badge}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text
              variant="caption"
              color={selected ? 'text' : 'textSoft'}
              numberOfLines={1}
              maxFontSizeMultiplier={1.3}
              style={selected && styles.labelActive}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  bar: {
    flexDirection: 'row',
    backgroundColor: t.colors.background,
    borderTopWidth: 1,
    borderTopColor: t.colors.line,
  },
  item: {
    flex: 1,
    height: NAVIGATION_BAR_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.space['2xs'],
  },
  indicator: {
    width: 56,
    height: 32,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicatorActive: { backgroundColor: t.colors.primary },
  labelActive: { fontFamily: t.fontFamily.semibold },
  badge: {
    position: 'absolute',
    top: -2,
    right: 6,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: t.radius.pill,
    // Ink, not lime: a count of open items is not "settled".
    backgroundColor: t.colors.primary,
    borderWidth: 1.5,
    borderColor: t.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontFamily: t.fontFamily.bold, fontSize: 10, lineHeight: 12 },
}));
