import { AjoPotIllustration } from '@/components/illustrations/ajo-pot';
import { EmptyState, Screen } from '@/components/ui';

/** Empty for now: the list of ajo and the start-an-ajo flow are not built yet. */
export function AjoScreen() {
  return (
    <Screen>
      <EmptyState
        illustration={<AjoPotIllustration />}
        title="No ajo yet"
        body="Everyone pays each cycle, and one number collects the whole pot."
      />
    </Screen>
  );
}
