import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
  Amount,
  Avatar,
  Button,
  Card,
  ListRow,
  Screen,
  SegmentedControl,
  Sheet,
  StatusPill,
  Text,
  useConfirm,
  useSnackbar,
} from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { formatNaira } from '@/lib/naira';
import { makeStyles, useTheme } from '@/theme';

import {
  deleteExpenseFromStore,
  EXPENSE_CATEGORIES,
  getPersonName,
  type PersonExpenseEntry,
  settleAllWithPerson,
  toggleExpensePersonSettled,
  useExpensesStore,
} from './expenses-store';

type DetailTab = 'expenses' | 'charts';

const TABS: readonly { value: DetailTab; label: string }[] = [
  { value: 'expenses', label: 'Expenses' },
  { value: 'charts', label: 'Charts' },
] as const;

export function PersonDetailScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const snackbar = useSnackbar();
  const confirm = useConfirm();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { people, peopleSummaries } = useExpensesStore();

  const [tab, setTab] = useState<DetailTab>('expenses');
  const [selectedEntry, setSelectedEntry] = useState<PersonExpenseEntry | null>(null);
  const [justSettledKey, setJustSettledKey] = useState(0);

  const summary = peopleSummaries.find((s) => s.person.id === id);
  const person = summary?.person ?? people.find((p) => p.id === id);

  if (!person) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Person' }} />
        <Card padding="lg">
          <Text variant="title">Person not found</Text>
          <Text variant="bodySm" color="textSoft">
            This person has no shared expenses yet.
          </Text>
          <Button label="Back to expenses" variant="secondary" onPress={() => router.back()} />
        </Card>
      </Screen>
    );
  }

  const netKobo = summary?.netKobo ?? 0;
  const entries = summary?.entries ?? [];
  const isOwedToYou = netKobo > 0;
  const isYouOwe = netKobo < 0;

  const handleRemind = () => {
    if (netKobo <= 0) {
      snackbar.show({ message: `${person.name} does not owe you right now` });
      return;
    }
    snackbar.show({
      message: `Reminder sent to ${person.name} for ${formatNaira(netKobo)}`,
    });
  };

  const handleSettleAll = async () => {
    if (netKobo === 0) return;
    const ok = await confirm({
      title: `Settle up with ${person.name}?`,
      message: isOwedToYou
        ? `Mark ${formatNaira(netKobo)} from ${person.name} as paid.`
        : `Mark ${formatNaira(Math.abs(netKobo))} you owe ${person.name} as paid.`,
      confirmLabel: 'Mark as paid',
    });
    if (ok) {
      settleAllWithPerson(person.id);
      setJustSettledKey((k) => k + 1);
      snackbar.show({ message: `Settled up with ${person.name}` });
    }
  };

  // Category totals for Charts tab
  const categoryTotals = EXPENSE_CATEGORIES.map((cat) => {
    const kobo = entries
      .filter((e) => e.expense.category === cat.value)
      .reduce((sum, e) => sum + e.expense.totalKobo, 0);
    return { ...cat, kobo };
  }).filter((c) => c.kobo > 0);

  const totalSharedKobo = entries.reduce((sum, e) => sum + e.expense.totalKobo, 0);

  return (
    <Screen>
      <Stack.Screen options={{ title: person.name }} />

      <View style={styles.container}>
        <Card padding="lg">
          <View style={styles.personHeader}>
            <Avatar name={person.name} />
            <View style={styles.personTitleWrap}>
              <Text variant="title" numberOfLines={1}>
                {person.name}
              </Text>
              <Text variant="bodySm" color={isYouOwe ? 'due' : 'textSoft'}>
                {isOwedToYou
                  ? `Owes you ${formatNaira(netKobo)}`
                  : isYouOwe
                    ? `You owe ${formatNaira(Math.abs(netKobo))}`
                    : 'All settled up'}
              </Text>
            </View>
            <StatusPill
              key={justSettledKey}
              status={netKobo === 0 ? 'paid' : 'owes'}
              label={isOwedToYou ? 'Owes' : isYouOwe ? 'You owe' : 'PAID'}
              land={justSettledKey > 0 && netKobo === 0}
            />
          </View>

          <View style={styles.balanceHero}>
            <Amount
              kobo={Math.abs(netKobo)}
              size="hero"
              color={isYouOwe ? 'due' : netKobo === 0 ? 'textMute' : 'text'}
            />
          </View>

          <View style={styles.headerActions}>
            {isOwedToYou ? (
              <Button
                label="Remind"
                variant="secondary"
                size="sm"
                icon="bell"
                onPress={handleRemind}
              />
            ) : null}
            {netKobo !== 0 ? (
              <Button
                label="Settle up"
                variant="outline"
                size="sm"
                icon="check"
                onPress={handleSettleAll}
              />
            ) : null}
            <Button
              label="Add expense"
              size="sm"
              icon="add"
              onPress={() =>
                router.push({
                  pathname: '/add-expense',
                  params: { personId: person.id },
                })
              }
            />
          </View>
        </Card>

        <SegmentedControl
          label="Person view tabs"
          options={TABS}
          value={tab}
          onChange={setTab}
        />

        {tab === 'expenses' ? (
          <View style={styles.section}>
            <Text variant="title" accessibilityRole="header">
              Expenses
            </Text>
            {entries.length > 0 ? (
              <Card padding="none" divided dividerInset="text">
                {entries.map((entry) => {
                  const { expense, deltaKobo, settled, payerSummary, splitSummary } = entry;
                  const topLine = `${expense.description} - ${formatNaira(expense.totalKobo)} - ${payerSummary}, ${splitSummary}`;
                  const debtLine =
                    deltaKobo > 0
                      ? `${person.name} owes ${formatNaira(deltaKobo)}`
                      : deltaKobo < 0
                        ? `You owe ${formatNaira(Math.abs(deltaKobo))}`
                        : 'No balance change';

                  return (
                    <ListRow
                      key={expense.id}
                      title={topLine}
                      subtitle={`${debtLine} · ${formatDate(expense.occurredAt)}${expense.groupName ? ` · ${expense.groupName}` : ''}`}
                      trailing={
                        <>
                          <Amount
                            kobo={Math.abs(deltaKobo)}
                            size="sm"
                            color={settled ? 'textMute' : deltaKobo < 0 ? 'due' : 'text'}
                          />
                          <StatusPill
                            status={settled ? 'paid' : 'owes'}
                            label={settled ? 'PAID' : 'Unpaid'}
                          />
                        </>
                      }
                      onPress={() => setSelectedEntry(entry)}
                    />
                  );
                })}
              </Card>
            ) : (
              <Card padding="md">
                <Text variant="bodySm" color="textSoft">
                  No shared expenses with {person.name} yet.
                </Text>
              </Card>
            )}
          </View>
        ) : (
          <View style={styles.section}>
            <Text variant="title" accessibilityRole="header">
              Shared spending by category
            </Text>
            <Card padding="md">
              <View style={styles.chartSummary}>
                <Text variant="caption" color="textMute">
                  Total shared bills ({entries.length})
                </Text>
                <Amount kobo={totalSharedKobo} size="lg" />
              </View>
              <View style={styles.barList}>
                {categoryTotals.map((cat) => {
                  const pct =
                    totalSharedKobo > 0 ? Math.round((cat.kobo / totalSharedKobo) * 100) : 0;
                  return (
                    <View key={cat.value} style={styles.barItem}>
                      <View style={styles.barHeader}>
                        <Text variant="labelSm">{cat.label}</Text>
                        <Text variant="bodySm" color="textSoft">
                          {formatNaira(cat.kobo)} ({pct}%)
                        </Text>
                      </View>
                      <View style={styles.barTrack}>
                        <View
                          style={[
                            styles.barFill,
                            {
                              width: `${Math.max(pct, 6)}%`,
                              backgroundColor: theme.colors.primary,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            </Card>
          </View>
        )}
      </View>

      <Sheet
        open={!!selectedEntry}
        onClose={() => setSelectedEntry(null)}
        title={selectedEntry?.expense.description}
        description={
          selectedEntry
            ? `${formatNaira(selectedEntry.expense.totalKobo)} · ${selectedEntry.payerSummary}, ${selectedEntry.splitSummary}`
            : undefined
        }
        footer={
          selectedEntry ? (
            <View style={styles.sheetActions}>
              <Button
                label={selectedEntry.settled ? 'Mark as unpaid' : 'Mark as paid'}
                block
                icon="check"
                onPress={() => {
                  toggleExpensePersonSettled(selectedEntry.expense.id, person.id);
                  if (!selectedEntry.settled) {
                    setJustSettledKey((k) => k + 1);
                  }
                  snackbar.show({
                    message: selectedEntry.settled ? 'Marked as unpaid' : 'Marked as paid',
                  });
                  setSelectedEntry(null);
                }}
              />
              <Button
                label="Delete expense"
                variant="danger"
                block
                icon="trash"
                onPress={async () => {
                  const targetId = selectedEntry.expense.id;
                  setSelectedEntry(null);
                  const ok = await confirm({
                    title: 'Delete this expense?',
                    message: 'Balances with everyone on this expense will be updated.',
                    confirmLabel: 'Delete expense',
                    destructive: true,
                  });
                  if (ok) {
                    deleteExpenseFromStore(targetId);
                    snackbar.show({ message: 'Expense deleted' });
                  }
                }}
              />
            </View>
          ) : undefined
        }
      >
        {selectedEntry ? (
          <Card padding="none" divided dividerInset="text">
            {selectedEntry.expense.shares.map((share) => {
              const memberName = getPersonName(people, share.personId);
              const paidRow = selectedEntry.expense.payers.find(
                (p) => p.personId === share.personId,
              );
              return (
                <ListRow
                  key={share.personId}
                  title={memberName}
                  subtitle={
                    paidRow && paidRow.amountKobo > 0
                      ? `Paid ${formatNaira(paidRow.amountKobo)} · Share ${formatNaira(share.amountKobo)}`
                      : `Share ${formatNaira(share.amountKobo)}`
                  }
                  trailing={<Amount kobo={share.amountKobo} size="sm" />}
                />
              );
            })}
          </Card>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  container: { gap: t.space.xl },
  personHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.sm,
  },
  personTitleWrap: {
    flex: 1,
    minWidth: 0,
    gap: t.space['3xs'],
  },
  balanceHero: {
    marginTop: t.space.md,
    marginBottom: t.space.md,
  },
  headerActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: t.space.xs,
  },
  section: { gap: t.space.sm },
  chartSummary: {
    gap: t.space['2xs'],
    marginBottom: t.space.md,
  },
  barList: { gap: t.space.md },
  barItem: { gap: t.space.xs },
  barHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  barTrack: {
    height: 10,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceMuted,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: t.radius.pill,
  },
  sheetActions: { gap: t.space.xs },
}));
