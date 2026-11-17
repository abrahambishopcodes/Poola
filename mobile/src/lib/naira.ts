/**
 * Naira formatting. Amounts are stored as integer kobo to avoid float drift.
 * Every amount on screen goes through here: ₦ sign, thousands separators,
 * kobo shown only when non-zero (or when `alwaysKobo` is set).
 */
export type NairaOptions = {
  /** Show a leading + or − sign. Default: only − for negatives. */
  sign?: 'auto' | 'always' | 'never';
  alwaysKobo?: boolean;
};

const MINUS = '−'; // true minus sign, same width as + in tabular figures

function groupThousands(whole: string) {
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function formatNaira(kobo: number, options: NairaOptions = {}): string {
  const { sign = 'auto', alwaysKobo = false } = options;
  const negative = kobo < 0;
  const abs = Math.abs(Math.round(kobo));
  const whole = groupThousands(String(Math.floor(abs / 100)));
  const fraction = abs % 100;
  const body =
    fraction !== 0 || alwaysKobo
      ? `₦${whole}.${String(fraction).padStart(2, '0')}`
      : `₦${whole}`;

  if (sign === 'never') return body;
  if (negative) return `${MINUS}${body}`;
  if (sign === 'always' && abs > 0) return `+${body}`;
  return body;
}

/** Spoken form for screen readers: "12,500 naira 50 kobo". */
export function speakNaira(kobo: number): string {
  const abs = Math.abs(Math.round(kobo));
  const naira = groupThousands(String(Math.floor(abs / 100)));
  const k = abs % 100;
  const prefix = kobo < 0 ? 'minus ' : '';
  return `${prefix}${naira} naira${k ? ` ${k} kobo` : ''}`;
}
