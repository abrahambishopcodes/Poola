import { GroupCircleIllustration } from '@/components/illustrations/group-circle';
import { EmptyState, Screen } from '@/components/ui';

/** Empty for now: the list of groups and the create-group flow are not built yet. */
export function GroupsScreen() {
  return (
    <Screen>
      <EmptyState
        illustration={<GroupCircleIllustration />}
        title="No groups yet"
        body="Share costs in an expense group, or raise money together in a contribution group."
      />
    </Screen>
  );
}
