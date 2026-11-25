import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { makeStyles, useTheme } from '@/theme';

import { Icon, type IconName } from './icon';
import { NavIcon, type NavIconName } from './nav-icon';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

export type NavigationItem<K extends string = string> = {
  key: K;
  label: string;
  icon: NavIconName;
  /** Small count on the icon (e.g. payments to confirm). Hidden at 0. */
  badge?: number;
};

export type NavigationAction = {
  label: string;
  icon: IconName;
  onPress: () => void;
};

export type NavigationBarProps<K extends string> = {
  /** An even number, so the action sits in the middle. */
  items: readonly NavigationItem<K>[];
  active: K;
  onSelect: (key: K) => void;
  /** The raised centre button: the app's one main action. */
  action: NavigationAction;
  /** Add the bottom safe-area inset (the app shell). Off in previews. */
  pinned?: boolean;
};

/** Bar height from its top edge, without the raised button or bottom inset. */
export const NAVIGATION_BAR_HEIGHT = 68;

const ACTION_RADIUS = 30;
/** Ground showing between the button and the bar. */
const NOTCH_GAP = 7;
const NOTCH_RADIUS = ACTION_RADIUS + NOTCH_GAP;
/** Rounds the shoulders where the bar meets the notch. */
const SHOULDER_RADIUS = 14;
const ACTION_SLOT = 88;
const ACTION_LABEL = ACTION_SLOT + 20;
/** Five labels share one row, so they grow less than body text. */
const LABEL_MAX_SCALE = 1.15;
const MAX_CONTENT_WIDTH = 600;

/** The button's centre sits on the bar's top edge, so half of it rises above. */
export const NAVIGATION_BAR_OVERHANG = ACTION_RADIUS;

/**
 * The bar's top edge: rounded corners and a notch that follows the button.
 * Each shoulder is a circle touching both the edge and the notch, so the curve
 * has no corner anywhere.
 */
function topEdge(width: number, corner: number) {
  const y = NAVIGATION_BAR_OVERHANG;
  const cx = width / 2;
  const reach = NOTCH_RADIUS + SHOULDER_RADIUS;
  const mouth = Math.sqrt(reach ** 2 - SHOULDER_RADIUS ** 2);
  const touchX = (mouth * NOTCH_RADIUS) / reach;
  const touchY = y + (SHOULDER_RADIUS * NOTCH_RADIUS) / reach;
  const shoulder = `${SHOULDER_RADIUS} ${SHOULDER_RADIUS} 0 0 1`;

  return [
    `M0 ${y + corner}`,
    `A${corner} ${corner} 0 0 1 ${corner} ${y}`,
    `H${cx - mouth}`,
    `A${shoulder} ${cx - touchX} ${touchY}`,
    `A${NOTCH_RADIUS} ${NOTCH_RADIUS} 0 0 0 ${cx + touchX} ${touchY}`,
    `A${shoulder} ${cx + mouth} ${y}`,
    `H${width - corner}`,
    `A${corner} ${corner} 0 0 1 ${width} ${y + corner}`,
  ].join(' ');
}

/**
 * Bottom navigation: destinations either side of one raised action. The notch
 * never moves; the active destination is marked by a duotone icon and an ink
 * label. Content scrolls behind the notch, so the bar is laid over the screen.
 */
export function NavigationBar<K extends string>({
  items,
  active,
  onSelect,
  action,
  pinned = true,
}: NavigationBarProps<K>) {
  const theme = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  // Phones know their width on the first frame. Web waits to be measured, so the server render matches.
  const [width, setWidth] = useState(process.env.EXPO_OS === 'web' ? 0 : window.width);
  const bottomInset = pinned ? insets.bottom : 0;
  const height = NAVIGATION_BAR_OVERHANG + NAVIGATION_BAR_HEIGHT + bottomInset;
  const edge = width > 0 ? topEdge(width, theme.radius.xl) : null;
  const middle = items.length / 2;

  const tab = (item: NavigationItem<K>) => {
    const selected = item.key === active;
    return (
      <Pressable
        key={item.key}
        accessibilityRole="tab"
        aria-selected={selected}
        accessibilityLabel={item.badge ? `${item.label}, ${item.badge} new` : item.label}
        android_ripple={{ color: theme.colors.ripple, borderless: true, radius: 32 }}
        onPress={() => {
          if (!selected) onSelect(item.key);
        }}
        style={styles.item}
      >
        <View>
          <NavIcon name={item.icon} selected={selected} />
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
          color={selected ? 'text' : 'textMute'}
          numberOfLines={1}
          maxFontSizeMultiplier={LABEL_MAX_SCALE}
          style={selected && styles.labelActive}
        >
          {item.label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View
      style={[styles.root, { height }]}
      pointerEvents="box-none"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <View style={styles.shape} pointerEvents="none">
        {edge ? (
          <Svg width={width} height={height}>
            <Path d={`${edge} V${height} H0 Z`} fill={theme.colors.surfaceMuted} />
            <Path d={edge} fill="none" stroke={theme.colors.lineStrong} strokeWidth={1} />
          </Svg>
        ) : null}
      </View>

      <View style={[styles.body, { paddingBottom: bottomInset }]}>
        <View style={styles.row} accessibilityRole="tablist">
          {items.slice(0, middle).map(tab)}
          {/* Extends the action's touch area to its label; the button itself is what screen readers hear. */}
          <Pressable
            accessible={false}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            focusable={false}
            onPress={action.onPress}
            style={styles.actionSlot}
          >
            <Text variant="caption" align="center" numberOfLines={1} maxFontSizeMultiplier={LABEL_MAX_SCALE} style={styles.actionLabel}>
              {action.label}
            </Text>
          </Pressable>
          {items.slice(middle).map(tab)}
        </View>
      </View>

      <PressableScale
        haptic
        accessibilityRole="button"
        accessibilityLabel={action.label}
        rippleColor={theme.colors.rippleOnPrimary}
        onPress={action.onPress}
        style={styles.action}
        contentStyle={styles.actionFill}
      >
        <Icon name={action.icon} size={28} color="textOnPrimary" />
      </PressableScale>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { width: '100%' },
  shape: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  body: { position: 'absolute', top: NAVIGATION_BAR_OVERHANG, left: 0, right: 0, bottom: 0, alignItems: 'center' },
  row: { flexDirection: 'row', width: '100%', maxWidth: MAX_CONTENT_WIDTH, height: NAVIGATION_BAR_HEIGHT },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: t.space['2xs'],
    paddingBottom: t.space.sm,
  },
  labelActive: { fontFamily: t.fontFamily.semibold },
  actionSlot: {
    width: ACTION_SLOT,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: t.space.sm,
  },
  // Wider than its slot, so the label never truncates when text is enlarged.
  actionLabel: { fontFamily: t.fontFamily.semibold, width: ACTION_LABEL, maxWidth: ACTION_LABEL },
  action: {
    alignSelf: 'center',
    borderRadius: t.radius.pill,
    boxShadow: t.shadow.button,
  },
  actionFill: {
    width: ACTION_RADIUS * 2,
    height: ACTION_RADIUS * 2,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -6,
    left: 14,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: t.radius.pill,
    // Ink, not lime: a count of open items is not "settled".
    backgroundColor: t.colors.primary,
    borderWidth: 1.5,
    borderColor: t.colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontFamily: t.fontFamily.bold, fontSize: 10, lineHeight: 12 },
}));
