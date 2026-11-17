import { formatDue } from '@/lib/dates';

import { Text } from './text';

export type DueLabelProps = {
  due: Date;
  now?: Date;
};

/**
 * "Due tomorrow", "Overdue by 2 days". Calm by default; rust only once a
 * date has passed, and never louder than that (no red, no exclamation).
 */
export function DueLabel({ due, now }: DueLabelProps) {
  const { label, tone, spoken } = formatDue(due, now);
  return (
    <Text
      variant="caption"
      color={tone === 'overdue' ? 'due' : tone === 'soon' ? 'textSoft' : 'textMute'}
      accessibilityLabel={`${label}. ${spoken}`}
      numberOfLines={1}
    >
      {label}
    </Text>
  );
}
