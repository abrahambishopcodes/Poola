import { useId, useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { makeStyles, useTheme } from '@/theme';

import { Text } from './text';

export type TextFieldProps = Omit<TextInputProps, 'style' | 'placeholderTextColor'> & {
  label: string;
  /** Shown under the field; replaced by `error` when present. */
  hint?: string;
  /** Names the problem and the fix: "Enter an amount above ₦0". */
  error?: string;
  /** Prefix inside the field, e.g. "₦" for amounts. */
  prefix?: string;
};

/**
 * Label above, tinted fill, ink ring on focus, error below.
 * Amount fields pass prefix="₦" and keyboardType="number-pad".
 */
export function TextField({ label, hint, error, prefix, editable = true, onFocus, onBlur, ...rest }: TextFieldProps) {
  const theme = useTheme();
  const styles = useStyles();
  const [focused, setFocused] = useState(false);
  const id = useId();
  const message = error ?? hint;

  return (
    <View style={styles.wrap}>
      <Text variant="labelSm" color="textSoft" nativeID={`${id}-label`}>
        {label}
      </Text>
      <View
        style={[
          styles.field,
          focused && styles.focused,
          !!error && styles.errored,
          !editable && styles.disabled,
        ]}
      >
        {prefix ? (
          <Text variant="amount" color="textMute">
            {prefix}
          </Text>
        ) : null}
        <TextInput
          accessibilityLabelledBy={`${id}-label`}
          accessibilityLabel={label}
          accessibilityHint={message}
          editable={editable}
          placeholderTextColor={theme.colors.textMute}
          selectionColor={theme.scheme === 'light' ? theme.colors.text : theme.colors.settled}
          cursorColor={theme.colors.focus}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, prefix ? styles.inputAmount : null]}
          {...rest}
        />
      </View>
      {message ? (
        <Text variant="caption" color={error ? 'error' : 'textMute'} accessibilityLiveRegion={error ? 'polite' : 'none'}>
          {message}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.space.xs },
  field: {
    minHeight: t.size.input,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space['2xs'],
    paddingHorizontal: t.space.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  focused: { borderColor: t.colors.focus },
  errored: { borderColor: t.colors.error },
  disabled: { opacity: 0.45 },
  input: {
    flex: 1,
    minHeight: t.size.input - 4,
    ...t.type.body,
    // TextInput adds its own vertical padding on Android; keep text centred.
    paddingVertical: 0,
    color: t.colors.text,
  },
  inputAmount: { ...t.type.amount, color: t.colors.text },
}));
