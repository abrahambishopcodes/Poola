import { router, useIsFocused } from 'expo-router';
import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/js-tabs';
import { use, useState } from 'react';
import { View } from 'react-native';

import { NavigationBar, useSnackbarOffset, type NavigationItem } from '@/components/ui';
import { makeStyles } from '@/theme';

/** Order here is the order in the bar. Keys are the route names in `app/(tabs)`. */
const destinations = [
  { key: 'expenses', label: 'Expenses', icon: 'expenses' },
  { key: 'groups', label: 'Groups', icon: 'groups' },
  { key: 'ajo', label: 'Ajo', icon: 'ajo' },
  { key: 'profile', label: 'Profile', icon: 'profile' },
] as const satisfies readonly NavigationItem[];

type Destination = (typeof destinations)[number]['key'];

/** Connects the navigation bar to the tab routes and the Add expense screen. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const styles = useStyles();
  const reportHeight = use(BottomTabBarHeightCallbackContext);
  const [height, setHeight] = useState(0);
  // Only lift snackbars while the tabs are on top, not under a pushed screen.
  useSnackbarOffset(useIsFocused() ? height : 0);

  const select = (key: Destination) => {
    const route = state.routes.find((r) => r.name === key);
    if (!route) return;
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!event.defaultPrevented) navigateToTab(route.key);
  };

  return (
    <View
      style={styles.overlay}
      pointerEvents="box-none"
      onLayout={(e) => {
        const next = e.nativeEvent.layout.height;
        setHeight(next);
        reportHeight?.(next);
      }}
    >
      <NavigationBar
        items={destinations}
        active={state.routes[state.index].name as Destination}
        onSelect={select}
        action={{ label: 'Add expense', icon: 'add', onPress: () => router.push('/add-expense') }}
      />
    </View>
  );
}

const useStyles = makeStyles(() => ({
  overlay: { position: 'absolute', left: 0, right: 0, bottom: 0 },
}));
