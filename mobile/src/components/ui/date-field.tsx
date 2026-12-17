import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useId, useMemo, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { formatDateLong, formatDay } from '@/lib/dates';
import { makeStyles, useTheme } from '@/theme';

import { Button } from './button';
import { Icon } from './icon';
import { IconButton } from './icon-button';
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

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAY_HEADERS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

function stripTime(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * A date input that looks like TextField and opens the platform's own picker:
 * the Material date dialog on Android, an inline calendar in a sheet on iOS,
 * and a themed inline month calendar in a sheet on Web.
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
  const [draft, setDraft] = useState<Date>(() => value ?? minimumDate ?? new Date());
  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const initial = value ?? minimumDate ?? new Date();
    return new Date(initial.getFullYear(), initial.getMonth(), 1);
  });
  const message = error ?? hint;

  const openPicker = () => {
    const base = value ?? minimumDate ?? new Date();
    setDraft(base);
    setViewMonth(new Date(base.getFullYear(), base.getMonth(), 1));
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
        <Text
          variant="body"
          color={value ? 'text' : 'textMute'}
          style={styles.value}
          numberOfLines={1}
        >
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
          {Platform.OS === 'web' ? (
            <WebMonthCalendar
              selected={draft}
              viewMonth={viewMonth}
              onChangeMonth={setViewMonth}
              onSelectDate={setDraft}
              minimumDate={minimumDate}
              maximumDate={maximumDate}
            />
          ) : (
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
          )}
        </Sheet>
      )}
    </View>
  );
}

function WebMonthCalendar({
  selected,
  viewMonth,
  onChangeMonth,
  onSelectDate,
  minimumDate,
  maximumDate,
}: {
  selected: Date;
  viewMonth: Date;
  onChangeMonth: (next: Date) => void;
  onSelectDate: (date: Date) => void;
  minimumDate?: Date;
  maximumDate?: Date;
}) {
  const styles = useStyles();
  const minDay = minimumDate ? stripTime(minimumDate) : null;
  const maxDay = maximumDate ? stripTime(maximumDate) : null;

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();

  const cells = useMemo(() => {
    const firstOfMonth = new Date(year, month, 1);
    // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const list: (Date | null)[] = [];
    for (let i = 0; i < startOffset; i += 1) list.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      list.push(new Date(year, month, day));
    }
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [month, year]);

  return (
    <View style={styles.calendar}>
      <View style={styles.calendarHeader}>
        <IconButton
          icon="back"
          label="Previous month"
          onPress={() => onChangeMonth(new Date(year, month - 1, 1))}
        />
        <Text variant="titleSm">
          {MONTH_NAMES[month]} {year}
        </Text>
        <IconButton
          icon="chevron"
          label="Next month"
          onPress={() => onChangeMonth(new Date(year, month + 1, 1))}
        />
      </View>

      <View style={styles.weekRow}>
        {WEEKDAY_HEADERS.map((wd) => (
          <View key={wd} style={styles.dayCell}>
            <Text variant="caption" color="textMute">
              {wd}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.daysGrid}>
        {cells.map((cellDate, idx) => {
          if (!cellDate) {
            return <View key={`empty-${idx}`} style={styles.dayCell} />;
          }
          const disabled =
            (minDay !== null && cellDate < minDay) ||
            (maxDay !== null && cellDate > maxDay);
          const isSelected = isSameCalendarDay(cellDate, selected);

          return (
            <View key={cellDate.toISOString()} style={styles.dayCell}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={formatDateLong(cellDate)}
                accessibilityState={{ selected: isSelected, disabled }}
                disabled={disabled}
                onPress={() => onSelectDate(cellDate)}
                style={[
                  styles.dayButton,
                  isSelected && styles.dayButtonSelected,
                  disabled && styles.dayButtonDisabled,
                ]}
              >
                <Text
                  variant="labelSm"
                  color={isSelected ? 'textOnPrimary' : disabled ? 'textMute' : 'text'}
                >
                  {cellDate.getDate()}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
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
  calendar: { gap: t.space.xs },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: t.space['3xs'],
  },
  dayButton: {
    width: 40,
    height: 40,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayButtonSelected: {
    backgroundColor: t.colors.primary,
  },
  dayButtonDisabled: {
    opacity: 0.35,
  },
}));
