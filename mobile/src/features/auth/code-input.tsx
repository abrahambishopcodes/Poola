import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Text } from '@/components/ui';
import { makeStyles, useTheme } from '@/theme';

export type CodeInputProps = {
  value: string;
  onChange: (code: string) => void;
  length?: number;
  error?: string;
  autoFocus?: boolean;
};

/**
 * A one-time code as separate cells over one real, invisible TextInput, so
 * paste, SMS autofill and screen readers all see a single field. The cell
 * being typed into gets the focus ring; an error rings every cell red.
 */
export function CodeInput({ value, onChange, length = 6, error, autoFocus = true }: CodeInputProps) {
  const theme = useTheme();
  const styles = useStyles();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, length - 1);

  return (
    <View style={styles.wrap}>
      <Pressable onPress={() => input.current?.focus()} style={styles.row} accessible={false}>
        {Array.from({ length }, (_, i) => (
          <View
            key={i}
            style={[styles.cell, focused && i === active && styles.focused, !!error && styles.errored]}
          >
            <Text variant="amountLg">{value[i] ?? ''}</Text>
          </View>
        ))}
        <TextInput
          ref={input}
          value={value}
          onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, length))}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={length}
          autoFocus={autoFocus}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={`${length}-digit code`}
          accessibilityHint={error}
          caretHidden
          selectionColor="transparent"
          cursorColor={theme.colors.focus}
          style={styles.hidden}
        />
      </Pressable>
      {error ? (
        <Text variant="caption" color="error" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.space.xs },
  row: { flexDirection: 'row', gap: t.space.xs },
  cell: {
    flex: 1,
    maxWidth: 56,
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  focused: { borderColor: t.colors.focus },
  errored: { borderColor: t.colors.error },
  // Covers the cells so a tap anywhere lands in the field; draws nothing.
  hidden: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0.011, color: 'transparent' },
}));
