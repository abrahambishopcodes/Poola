import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { SplitNoteIllustration } from '@/components/illustrations/split-note';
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
import { formatDate } from '@/lib/dates';
import { formatNaira } from '@/lib/naira';
import { makeStyles } from '@/theme';

import { type PersonBalanceSummary, useExpensesStore } from './expenses-store';

type FilterTab = 'all' | 'owed' | 'owing';

const FILTER_OPTIONS: readonly { value: FilterTab; label: string }[] = [
  { value: 'all', label: 'All people' },
  { value: 'owed', label: 'Owes you' },
  { value: 'owing', label: 'You owe' },
] as const;

export function ExpensesScreen() {
  const styles = useStyles();
  const { expenses, totalOwedToYouKobo, totalYouOweKobo, peopleSummaries } = useExpensesStore();
  const [filter, setFilter] = useState<FilterTab>('all');

  if (expenses.length === 0) {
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

  const activePeople = peopleSummaries.filter((p) => {
    if (filter === 'owed') return p.netKobo > 0;
    if (filter === 'owing') return p.netKobo < 0;
    return p.netKobo !== 0;
  });

  const settledPeople = filter === 'all' ? peopleSummaries.filter((p) => p.netKobo === 0) : [];

  return (
    <Screen>
      <View style={styles.container}>
        <Card padding="lg">
          <View style={styles.summaryHeader}>
            <Text variant="caption" color="textMute">
              Overall balance summary
            </Text>
            <Text variant="bodySm" color="textSoft">
              You owe {formatNaira(totalYouOweKobo)} and you are owed{' '}
              {formatNaira(totalOwedToYouKobo)}
            </Text>
          </View>

          <View style={styles.summaryGrid}>
            <View style={styles.summaryCol}>
              <Text variant="caption" color="textMute">
                Owes you
              </Text>
              <Amount kobo={totalOwedToYouKobo} size="lg" />
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryCol}>
              <Text variant="caption" color="textMute">
                You owe
              </Text>
              <Amount
                kobo={totalYouOweKobo}
                size="lg"
                color={totalYouOweKobo > 0 ? 'due' : 'text'}
              />
            </View>
          </View>
        </Card>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text variant="title" accessibilityRole="header">
              People
            </Text>
            <Button
              label="Log expense"
              size="sm"
              icon="add"
              onPress={() => router.push('/add-expense')}
            />
          </View>

          <SegmentedControl
            label="Filter people balances"
            options={FILTER_OPTIONS}
            value={filter}
            onChange={setFilter}
          />

          {activePeople.length > 0 ? (
            <Card padding="none" divided>
              {activePeople.map((summary) => (
                <PersonBalanceRow key={summary.person.id} summary={summary} />
              ))}
            </Card>
          ) : (
            <Card padding="md">
              <Text variant="bodySm" color="textSoft">
                {filter === 'owed'
                  ? 'Nobody currently owes you.'
                  : filter === 'owing'
                    ? 'You do not currently owe anyone.'
                    : 'All shared balances are settled up.'}
              </Text>
            </Card>
          )}
        </View>

        {settledPeople.length > 0 ? (
          <View style={styles.section}>
            <Text variant="title" accessibilityRole="header">
              Settled
            </Text>
            <Card padding="none" divided>
              {settledPeople.map((summary) => (
                <PersonBalanceRow key={summary.person.id} summary={summary} />
              ))}
            </Card>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

function PersonBalanceRow({ summary }: { summary: PersonBalanceSummary }) {
  const { person, netKobo, expenseCount, lastActivityAt, latestDescription } = summary;
  const countLabel = `${expenseCount} ${expenseCount === 1 ? 'Expense' : 'Expenses'}`;
  const subtitle = `${countLabel} · ${latestDescription} · ${formatDate(lastActivityAt)}`;

  const isOwedToYou = netKobo > 0;
  const isYouOwe = netKobo < 0;

  return (
    <ListRow
      title={person.name}
      subtitle={subtitle}
      leading={<Avatar name={person.name} />}
      trailing={
        <>
          <Amount
            kobo={Math.abs(netKobo)}
            color={isYouOwe ? 'due' : netKobo === 0 ? 'textMute' : 'text'}
          />
          <StatusPill
            status={netKobo === 0 ? 'paid' : 'owes'}
            label={isOwedToYou ? 'Owes you' : isYouOwe ? 'You owe' : 'PAID'}
          />
        </>
      }
      chevron
      onPress={() =>
        router.push({
          pathname: '/person/[id]',
          params: { id: person.id },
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
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.space.sm,
  },
}));
