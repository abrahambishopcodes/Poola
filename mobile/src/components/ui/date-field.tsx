import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useId, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { formatDateLong, formatDay } from '@/lib/dates';
import { makeStyles, useTheme } from '@/theme';

import { Button } from './button';
import { Icon } from './icon';
import { Sheet } from './sheet';
import { Text } from './text';

export type DateFieldProps = {
  label: string;
  value: Date | null;
  onChange: (date: Date) => void;
  placeholder?: string;
  hint?: string;
  error?: string;
  minimumDate?: Date;
  maximumDate?: Date;
};

/**
 * A date input that looks like TextField and opens the platform's own picker:
 * the Material date dialog on Android, an inline calendar in a sheet on iOS.
 * Shows dates as "Fri 21 Nov" style via lib/dates.
 */
export function DateField({
  label,
  value,
  onChange,
  placeholder = 'Pick a date',
  hint,
  error,
  minimumDate,
  maximumDate,
}: DateFieldProps) {
  const theme = useTheme();
  const styles = useStyles();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(value ?? new Date());
  const message = error ?? hint;

  const openPicker = () => {
    setDraft(value ?? new Date());
    setOpen(true);
  };

  return (
    <View style={styles.wrap}>
      <Text variant="labelSm" color="textSoft" nativeID={`${id}-label`}>
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value ? formatDateLong(value) : 'not set'}`}
        accessibilityHint="Opens a date picker"
        android_ripple={{ color: theme.colors.ripple, foreground: true }}
        onPress={openPicker}
        style={[styles.field, open && styles.focused, !!error && styles.errored]}
      >
        <Text variant="body" color={value ? 'text' : 'textMute'} style={styles.value} numberOfLines={1}>
          {value ? formatDay(value) : placeholder}
        </Text>
        <Icon name="calendar" size={theme.size.iconSm} color="textSoft" />
      </Pressable>
      {message ? (
        <Text variant="caption" color={error ? 'error' : 'textMute'}>
          {message}
        </Text>
      ) : null}

      {Platform.OS === 'android' ? (
        open ? (
          <DateTimePicker
            value={draft}
            mode="date"
            presentation="dialog"
            minimumDate={minimumDate}
            maximumDate={maximumDate}
            accentColor={theme.colors.text}
            positiveButton={{ label: 'Set date' }}
            negativeButton={{ label: 'Cancel' }}
            onValueChange={(_, date) => {
              setOpen(false);
              onChange(date);
            }}
            onDismiss={() => setOpen(false)}
          />
        ) : null
      ) : (
        <Sheet
          open={open}
          onClose={() => setOpen(false)}
          title={label}
          footer={
            <Button
              label="Set date"
              block
              onPress={() => {
                setOpen(false);
                onChange(draft);
              }}
            />
          }
        >
          <DateTimePicker
            value={draft}
            mode="date"
            display="inline"
            minimumDate={minimumDate}
            maximumDate={maximumDate}
            accentColor={theme.colors.text}
            themeVariant={theme.scheme}
            onValueChange={(_, date) => setDraft(date)}
          />
        </Sheet>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.space.xs },
  field: {
    minHeight: t.size.input,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.xs,
    paddingHorizontal: t.space.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  focused: { borderColor: t.colors.focus },
  errored: { borderColor: t.colors.error },
  value: { flex: 1 },
}));
