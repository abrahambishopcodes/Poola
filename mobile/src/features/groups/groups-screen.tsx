import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { GroupCircleIllustration } from '@/components/illustrations/group-circle';
import {
  Amount,
  Avatar,
  Button,
  Card,
  EmptyState,
  ListRow,
  Screen,
  SegmentedControl,
  StatusPill,
  Text,
} from '@/components/ui';
import { useExpensesStore } from '@/features/expenses/expenses-store';
import { formatNaira } from '@/lib/naira';
import { makeStyles, useTheme } from '@/theme';

import {
  computeContributionSummary,
  computeExpenseGroupSummary,
  type GroupRecord,
  useGroupsStore,
} from './groups-store';

type GroupFilter = 'all' | 'contributions' | 'expenses';

const FILTER_OPTIONS: readonly { value: GroupFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'contributions', label: 'Savings pools' },
  { value: 'expenses', label: 'Expense groups' },
] as const;

export function GroupsScreen() {
  const styles = useStyles();
  const groups = useGroupsStore();
  const { expenses } = useExpensesStore();
  const [filter, setFilter] = useState<GroupFilter>('all');

  if (groups.length === 0) {
    return (
      <Screen>
        <EmptyState
          illustration={<GroupCircleIllustration />}
          title="No groups yet"
          body="Pool money towards a shared target in a contribution group, or split ongoing costs in an expense group."
          action={{
            label: 'Create a group',
            onPress: () => router.push('/create-group'),
          }}
        />
      </Screen>
    );
  }

  const contributionGroups = groups.filter((g) => g.type === 'contributions');
  const expenseGroups = groups.filter((g) => g.type === 'expenses');

  let totalRaisedKobo = 0;
  let totalExpectedKobo = 0;
  for (const cg of contributionGroups) {
    if (cg.closed) continue;
    const summary = computeContributionSummary(cg);
    totalRaisedKobo += summary.raisedKobo;
    totalExpectedKobo += summary.expectedPoolKobo;
  }

  let groupNetKobo = 0;
  for (const eg of expenseGroups) {
    if (eg.closed) continue;
    const summary = computeExpenseGroupSummary(eg, expenses);
    groupNetKobo += summary.yourNetKobo;
  }

  const visible = groups.filter((group) => filter === 'all' || group.type === filter);
  const activeGroups = visible.filter((g) => !g.closed);
  const closedGroups = visible.filter((g) => g.closed);

  return (
    <Screen
      footer={
        <Button
          label="Create group"
          icon="add"
          arrow
          block
          onPress={() =>
            router.push({
              pathname: '/create-group',
              params: filter === 'expenses' ? { type: 'expenses' } : { type: 'contributions' },
            })
          }
        />
      }
    >
      <View style={styles.container}>
        <Card padding="lg">
          <View style={styles.summaryHeader}>
            <Text variant="caption" color="textMute">
              Groups overview
            </Text>
            <Text variant="bodySm" color="textSoft">
              {contributionGroups.length}{' '}
              {contributionGroups.length === 1 ? 'savings pool' : 'savings pools'} ·{' '}
              {expenseGroups.length}{' '}
              {expenseGroups.length === 1 ? 'expense group' : 'expense groups'}
            </Text>
          </View>

          <View style={styles.summaryGrid}>
            <View style={styles.summaryCol}>
              <Text variant="caption" color="textMute">
                Pools raised
              </Text>
              <Amount kobo={totalRaisedKobo} size="lg" />
              {totalExpectedKobo > 0 ? (
                <Text variant="caption" color="textMute">
                  of {formatNaira(totalExpectedKobo)} goal
                </Text>
              ) : null}
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryCol}>
              <Text variant="caption" color="textMute">
                {groupNetKobo < 0 ? 'You owe in groups' : 'Owed in groups'}
              </Text>
              <Amount
                kobo={Math.abs(groupNetKobo)}
                size="lg"
                color={groupNetKobo < 0 ? 'due' : 'text'}
              />
              <Text variant="caption" color="textMute">
                {groupNetKobo === 0 ? 'All even' : 'Expense groups'}
              </Text>
            </View>
          </View>
        </Card>

        <View style={styles.section}>
          <SegmentedControl
            label="Filter groups"
            options={FILTER_OPTIONS}
            value={filter}
            onChange={setFilter}
          />

          {activeGroups.length > 0 ? (
            <Card padding="none" divided>
              {activeGroups.map((group) => (
                <GroupListItem key={group.id} group={group} />
              ))}
            </Card>
          ) : (
            <Card padding="md">
              <Text variant="bodySm" color="textSoft">
                {filter === 'contributions'
                  ? 'No active savings pools yet. Tap Create group to set a target.'
                  : filter === 'expenses'
                    ? 'No active expense groups yet.'
                    : 'No active groups right now.'}
              </Text>
            </Card>
          )}
        </View>

        {closedGroups.length > 0 ? (
          <View style={styles.section}>
            <Text variant="title" accessibilityRole="header">
              Closed
            </Text>
            <Card padding="none" divided>
              {closedGroups.map((group) => (
                <GroupListItem key={group.id} group={group} />
              ))}
            </Card>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

function GroupListItem({ group }: { group: GroupRecord }) {
  const styles = useStyles();
  const theme = useTheme();
  const { expenses } = useExpensesStore();

  if (group.type === 'contributions') {
    const summary = computeContributionSummary(group);
    const modeTag =
      group.contributionMode === 'fixed_target'
        ? group.locked
          ? 'Fixed target'
          : 'Target · unlocked'
        : `${formatNaira(summary.perPersonKobo)} each`;

    const memberCountLabel = group.intendedMemberCount
      ? `${group.members.length}/${group.intendedMemberCount} members`
      : `${group.members.length} members`;
    const subtitle = `${memberCountLabel} · ${modeTag} · ${summary.paidCount}/${summary.contributorCount} paid`;

    const isComplete =
      summary.expectedPoolKobo > 0 && summary.raisedKobo >= summary.expectedPoolKobo;
    const pillStatus = group.closed
      ? 'part'
      : isComplete
        ? 'paid'
        : !summary.collectingOpen
          ? 'pending'
          : summary.raisedKobo > 0
            ? 'part'
            : 'owes';
    const pillLabel = group.closed
      ? 'Closed'
      : isComplete
        ? 'PAID'
        : !summary.collectingOpen
          ? 'Draft'
          : `${summary.progressPercent}%`;

    return (
      <View>
        <ListRow
          title={group.name}
          subtitle={subtitle}
          leading={<Avatar name={group.name} />}
          trailing={
            <>
              <Amount kobo={summary.raisedKobo} />
              <StatusPill status={pillStatus} label={pillLabel} />
            </>
          }
          chevron
          onPress={() =>
            router.push({
              pathname: '/group/[id]',
              params: { id: group.id },
            })
          }
        />
        {summary.expectedPoolKobo > 0 ? (
          <View style={styles.progressWrap}>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.max(summary.progressPercent, summary.raisedKobo > 0 ? 5 : 0)}%`,
                    backgroundColor: isComplete ? theme.colors.settled : theme.colors.primary,
                  },
                ]}
              />
            </View>
          </View>
        ) : null}
      </View>
    );
  }

  const expSummary = computeExpenseGroupSummary(group, expenses);
  const yourNet = expSummary.yourNetKobo;
  const subtitle = `${group.members.length} members · ${expSummary.expenseCount} ${
    expSummary.expenseCount === 1 ? 'expense' : 'expenses'
  }`;

  return (
    <ListRow
      title={group.name}
      subtitle={subtitle}
      leading={<Avatar name={group.name} />}
      trailing={
        <>
          <Amount
            kobo={Math.abs(yourNet)}
            color={yourNet < 0 ? 'due' : yourNet === 0 ? 'textMute' : 'text'}
          />
          <StatusPill
            status={group.closed ? 'part' : yourNet === 0 ? 'paid' : 'owes'}
            label={
              group.closed
                ? 'Closed'
                : yourNet > 0
                  ? 'Owes you'
                  : yourNet < 0
                    ? 'You owe'
                    : 'PAID'
            }
          />
        </>
      }
      chevron
      onPress={() =>
        router.push({
          pathname: '/group/[id]',
          params: { id: group.id },
        })
      }
    />
  );
}

const useStyles = makeStyles((t) => ({
  container: { gap: t.space.xl },
  summaryHeader: { gap: t.space['2xs'], marginBottom: t.space.md },
  summaryGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.space.md,
  },
  summaryCol: { flex: 1, gap: t.space['2xs'] },
  summaryDivider: {
    width: 1,
    alignSelf: 'stretch',
    backgroundColor: t.colors.line,
  },
  section: { gap: t.space.sm },
  progressWrap: {
    paddingLeft: t.space.md + 40 + t.space.sm,
    paddingRight: t.space.md,
    paddingBottom: t.space.sm,
  },
  progressTrack: {
    height: 6,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceMuted,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: t.radius.pill,
  },
}));
