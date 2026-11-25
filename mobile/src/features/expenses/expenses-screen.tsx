import { router } from 'expo-router';

import { SplitNoteIllustration } from '@/components/illustrations/split-note';
import { EmptyState, Screen } from '@/components/ui';

/** Empty for now: the list of expenses is not built yet. */
export function ExpensesScreen() {
  return (
    <Screen>
      <EmptyState
        illustration={<SplitNoteIllustration />}
        title="No expenses yet"
        body="Add an expense to split it with anyone. You keep one balance with each person."
        action={{ label: 'Add an expense', onPress: () => router.push('/add-expense') }}
      />
    </Screen>
  );
}
