export type AjoFrequency = 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY';

export type ScheduleInput = {
  startsOn: string;
  slots: number;
  frequency: AjoFrequency;
  weekdays?: number[];
  daysToPay?: number | null;
};

export type ScheduledCycle = {
  number: number;
  opensOn: string;
  dueOn: string;
};

const DAY_MS = 86_400_000;

function parseDay(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Invalid date');
  const day = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== value) {
    throw new Error('Invalid date');
  }
  return day;
}

function formatDay(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function addDays(value: Date, count: number): Date {
  return new Date(value.getTime() + count * DAY_MS);
}

function weekday(value: Date): number {
  return ((value.getUTCDay() + 6) % 7) + 1;
}

function monthAt(anchor: Date, offset: number): Date {
  const year = anchor.getUTCFullYear();
  const month = anchor.getUTCMonth() + offset;
  const first = new Date(Date.UTC(year, month, 1));
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(anchor.getUTCDate(), last)));
}

export function watStartOfDay(day: string): Date {
  return new Date(parseDay(day).getTime() - 60 * 60 * 1000);
}

export function watDayAt(instant: Date): string {
  return new Date(instant.getTime() + 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function scheduleAjo(input: ScheduleInput): ScheduledCycle[] {
  const anchor = parseDay(input.startsOn);
  if (!Number.isInteger(input.slots) || input.slots < 3 || input.slots > 30) {
    throw new Error('Slots must be between 3 and 30');
  }
  const selected = input.weekdays ?? [];
  if (input.frequency === 'DAILY') {
    if (selected.length < 3 || selected.length > 7 || new Set(selected).size !== selected.length || selected.some((day) => !Number.isInteger(day) || day < 1 || day > 7)) {
      throw new Error('Choose 3 to 7 distinct weekdays');
    }
    if (input.daysToPay != null) throw new Error('Daily cycles are due on their own day');
  } else {
    if (selected.length) throw new Error('Weekdays apply only to daily Ajo');
    const daysToPay = input.daysToPay ?? 3;
    if (!Number.isInteger(daysToPay) || daysToPay < 1 || daysToPay > 6) {
      throw new Error('Days to pay must be between 1 and 6');
    }
  }

  const cycles: ScheduledCycle[] = [];
  let daily = anchor;
  for (let index = 0; index < input.slots; index++) {
    let opens: Date;
    if (input.frequency === 'DAILY') {
      while (!selected.includes(weekday(daily))) daily = addDays(daily, 1);
      opens = daily;
      daily = addDays(daily, 1);
    } else if (input.frequency === 'WEEKLY') {
      opens = addDays(anchor, 7 * index);
    } else if (input.frequency === 'BIWEEKLY') {
      opens = addDays(anchor, 14 * index);
    } else {
      opens = monthAt(anchor, index);
    }
    cycles.push({
      number: index + 1,
      opensOn: formatDay(opens),
      dueOn: formatDay(addDays(opens, input.frequency === 'DAILY' ? 0 : (input.daysToPay ?? 3) - 1)),
    });
  }
  return cycles;
}
