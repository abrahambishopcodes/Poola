import { StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

import { useSchemePreference } from './color-scheme';
import { themes, type Theme } from './theme';

/** The current theme. Light by default; see color-scheme.ts for the preference. */
export function useTheme(): Theme {
  const preference = useSchemePreference();
  const system = useColorScheme();
  const scheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
  return themes[scheme];
}

type Styles = { readonly [key: string]: ViewStyle | TextStyle | ImageStyle };

const cache = new WeakMap<object, Partial<Record<Theme['scheme'], unknown>>>();

/**
 * Define styles once at module scope from the theme, then read them in a
 * component. Each scheme's StyleSheet is created once and cached.
 *
 *   const useStyles = makeStyles((t) => ({ row: { padding: t.space.md } }));
 *   function Row() { const styles = useStyles(); ... }
 */
export function makeStyles<S extends Styles>(factory: (theme: Theme) => S & Styles) {
  return function useStyles(): Readonly<S> {
    const theme = useTheme();
    let entry = cache.get(factory);
    if (!entry) {
      entry = {};
      cache.set(factory, entry);
    }
    let styles = entry[theme.scheme] as Readonly<S> | undefined;
    if (!styles) {
      styles = StyleSheet.create(factory(theme) as never) as Readonly<S>;
      entry[theme.scheme] = styles;
    }
    return styles;
  };
}
