import { SymbolView, type SymbolViewProps } from 'expo-symbols';

import { useTheme, type ColorRoles } from '@/theme';

/**
 * Every icon in the app, by meaning. Each maps to an SF Symbol on iOS and a
 * Material Symbol on Android/web, so both platforms get their native glyphs in
 * one consistent stroke. Add new icons here, never inline.
 */
const icons = {
  add: { ios: 'plus', android: 'add', web: 'add' },
  back: { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' },
  chevron: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  arrow: { ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' },
  bell: { ios: 'bell', android: 'notifications', web: 'notifications' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  people: { ios: 'person.2', android: 'group', web: 'group' },
  person: { ios: 'person', android: 'person', web: 'person' },
  wallet: { ios: 'creditcard', android: 'account_balance_wallet', web: 'account_balance_wallet' },
  calendar: { ios: 'calendar', android: 'calendar_today', web: 'calendar_today' },
  clock: { ios: 'clock', android: 'schedule', web: 'schedule' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  more: { ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  trash: { ios: 'trash', android: 'delete', web: 'delete' },
  alert: { ios: 'exclamationmark.circle', android: 'error', web: 'error' },
  home: { ios: 'house', android: 'home', web: 'home' },
  phone: { ios: 'iphone', android: 'smartphone', web: 'smartphone' },
  list: { ios: 'list.bullet', android: 'list', web: 'list' },
  lock: { ios: 'lock', android: 'lock', web: 'lock' },
  bank: { ios: 'building.columns', android: 'account_balance', web: 'account_balance' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  info: { ios: 'info.circle', android: 'info', web: 'info' },
} as const satisfies Record<string, SymbolViewProps['name']>;

export type IconName = keyof typeof icons;

type IconColor = Extract<
  keyof ColorRoles,
  'text' | 'textSoft' | 'textMute' | 'textOnPrimary' | 'textOnSettled' | 'textOnError' | 'textOnInverse' | 'due' | 'error'
>;

export type IconProps = {
  name: IconName;
  size?: number;
  color?: IconColor;
};

export function Icon({ name, size, color = 'text' }: IconProps) {
  const theme = useTheme();
  return (
    <SymbolView
      name={icons[name]}
      size={size ?? theme.size.icon}
      tintColor={theme.colors[color]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
