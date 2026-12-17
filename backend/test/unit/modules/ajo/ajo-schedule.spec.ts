import { scheduleAjo, watDayAt, watStartOfDay } from '../../../../src/modules/ajo/ajo-schedule.js';

describe('Ajo schedule', () => {
  it('opens a 10-slot Monday, Wednesday, Friday Ajo on the fourth Monday', () => {
    const schedule = scheduleAjo({ startsOn: '2026-12-14', slots: 10, frequency: 'DAILY', weekdays: [1, 3, 5] });
    expect(schedule[0]).toEqual({ number: 1, opensOn: '2026-12-14', dueOn: '2026-12-14' });
    expect(schedule[9].opensOn).toBe('2027-01-04');
  });

  it('preserves the original monthly anchor across shorter months', () => {
    const schedule = scheduleAjo({ startsOn: '2027-01-31', slots: 4, frequency: 'MONTHLY', daysToPay: 3 });
    expect(schedule.map((cycle) => cycle.opensOn)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  });

  it('uses WAT rather than UTC for day boundaries', () => {
    expect(watStartOfDay('2026-12-16').toISOString()).toBe('2026-12-15T23:00:00.000Z');
    expect(watDayAt(new Date('2026-12-15T23:30:00.000Z'))).toBe('2026-12-16');
  });

  it('rejects duplicate weekdays and invalid dates', () => {
    expect(() => scheduleAjo({ startsOn: '2026-02-30', slots: 3, frequency: 'WEEKLY' })).toThrow();
    expect(() => scheduleAjo({ startsOn: '2026-12-14', slots: 3, frequency: 'DAILY', weekdays: [1, 1, 3] })).toThrow();
  });
});
