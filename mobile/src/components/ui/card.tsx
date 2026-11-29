import { Children, Fragment, isValidElement } from 'react';
import { View, type ViewProps } from 'react-native';

import { makeStyles, useTheme } from '@/theme';

export type CardProps = ViewProps & {
  /** Add the soft daylight shadow (light only). For a card that floats over other content. */
  lifted?: boolean;
  /** Inner padding. Grouped lists use 'none' and let rows pad themselves. */
  padding?: 'none' | 'md' | 'lg';
  /** Insert inset hairlines between children (grouped list). */
  divided?: boolean;
  /** Where dividers start: after a leading avatar (default) or at the text edge for rows without one. */
  dividerInset?: 'avatar' | 'text';
};

/**
 * A container: grouped list, summary, form section. Flat by default, with a
 * hairline ring; elevation comes from tone, not shadow. Never nest cards.
 */
export function Card({
  lifted = false,
  padding = 'md',
  divided = false,
  dividerInset = 'avatar',
  style,
  children,
  ...rest
}: CardProps) {
  const theme = useTheme();
  const styles = useStyles();
  const items = divided ? Children.toArray(children).filter(isValidElement) : null;

  return (
    <View
      style={[styles.base, styles[padding], lifted && { boxShadow: theme.shadow.card }, style]}
      {...rest}
    >
      {items
        ? items.map((child, i) => (
            <Fragment key={child.key ?? i}>
              {i > 0 && <View style={[styles.divider, dividerInset === 'text' && styles.dividerText]} />}
              {child}
            </Fragment>
          ))
        : children}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  base: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    borderWidth: 1,
    borderColor: t.colors.line,
    overflow: 'hidden',
  },
  none: {},
  md: { padding: t.space.md },
  lg: { padding: t.space.xl },
  // Inset to start after a 40dp avatar + 12 gap + 16 padding.
  divider: { height: 1, backgroundColor: t.colors.line, marginLeft: t.space.md + 40 + t.space.sm },
  dividerText: { marginLeft: t.space.md },
}));
