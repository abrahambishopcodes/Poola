import { Contact } from 'expo-contacts';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  Amount,
  Button,
  Card,
  Icon,
  Screen,
  SegmentedControl,
  Sheet,
  Text,
  TextField,
  useSnackbar,
} from '@/components/ui';
import { formatNaira } from '@/lib/naira';
import { makeStyles } from '@/theme';

import {
  addExpenseToStore,
  calculateSplitDistribution,
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
  type Person,
  type SplitMode,
  useExpensesStore,
} from './expenses-store';
import { getGroup, useGroupsStore } from '@/features/groups/groups-store';

const modes: { value: SplitMode; label: string }[] = [
  { value: 'equally', label: 'Equal' },
  { value: 'percentage', label: '%' },
  { value: 'shares', label: 'Shares' },
  { value: 'unequally', label: 'Unequal' },
];

const QUICK_GROUPS = ['Weekend Trip', 'Flatmates', 'Friday Suya', 'Office Lunch'] as const;

export function AddExpenseScreen() {
  const styles = useStyles();
  const snackbar = useSnackbar();
  const params = useLocalSearchParams<{ personId?: string; groupId?: string; groupName?: string }>();
  const { people: storedPeople } = useExpensesStore();
  const allGroups = useGroupsStore();
  const expenseGroups = useMemo(
    () => allGroups.filter((g) => g.type === 'expenses' && !g.closed),
    [allGroups],
  );
  const initialGroup = useMemo(
    () =>
      getGroup(params.groupId) ??
      allGroups.find(
        (g) =>
          g.type === 'expenses' &&
          !!params.groupName &&
          g.name.toLowerCase() === params.groupName.toLowerCase(),
      ),
    [allGroups, params.groupId, params.groupName],
  );

  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('FOOD');
  const [people, setPeople] = useState<Person[]>(() => {
    const base = storedPeople.length > 0 ? [...storedPeople] : [{ id: 'you', name: 'You' }];
    if (initialGroup) {
      for (const m of initialGroup.members) {
        if (!base.some((p) => p.id === m.id)) {
          base.push({ id: m.id, name: m.name, email: m.email, phone: m.phone });
        }
      }
    }
    return base;
  });
  const [newPersonInput, setNewPersonInput] = useState('');
  const [participants, setParticipants] = useState<string[]>(() => {
    if (initialGroup) {
      return initialGroup.members.map((m) => m.id);
    }
    const initial = ['you'];
    if (params.personId && params.personId !== 'you') initial.push(params.personId);
    return initial;
  });
  const [payers, setPayers] = useState<string[]>(['you']);
  const [contributions, setContributions] = useState<Record<string, string>>({});
  const [mode, setMode] = useState<SplitMode>('equally');
  const [values, setValues] = useState<Record<string, string>>({});
  const [selectedGroupId, setSelectedGroupId] = useState<string | undefined>(initialGroup?.id);
  const [groupName, setGroupName] = useState<string | undefined>(
    initialGroup?.name ?? params.groupName,
  );
  const [groupSheetOpen, setGroupSheetOpen] = useState(false);
  const [customGroupInput, setCustomGroupInput] = useState('');
  const [error, setError] = useState('');

  const totalKobo = Math.round((Number(amount.replace(/,/g, '')) || 0) * 100);
  const rawValues = useMemo(
    () =>
      participants.map((id) => {
        const fallback = mode === 'shares' ? '1' : '0';
        return Number(values[id] ?? fallback) || 0;
      }),
    [mode, participants, values],
  );
  const exactKoboValues = useMemo(
    () => rawValues.map((value) => Math.round(value * 100)),
    [rawValues],
  );

  const allocated =
    mode === 'equally'
      ? totalKobo
      : mode === 'percentage' || mode === 'shares'
        ? rawValues.reduce((sum, n) => sum + n, 0)
        : exactKoboValues.reduce((sum, n) => sum + n, 0);

  const splitIsValid =
    mode === 'equally' ||
    (mode === 'percentage'
      ? Math.abs(allocated - 100) < 0.01
      : mode === 'shares'
        ? allocated > 0
        : allocated === totalKobo);

  const distribution = useMemo(
    () =>
      calculateSplitDistribution({
        totalKobo,
        participants,
        payers,
        mode,
        rawValues,
        exactKoboValues,
      }),
    [exactKoboValues, mode, participants, payers, rawValues, totalKobo],
  );

  const addPerson = (person: Person) => {
    const duplicate = people.find(
      (p) =>
        p.id === person.id ||
        (!!person.email && p.email?.toLowerCase() === person.email.toLowerCase()) ||
        (!!person.phone && p.phone === person.phone) ||
        p.name.trim().toLowerCase() === person.name.trim().toLowerCase(),
    );
    if (duplicate) {
      setParticipants((all) => (all.includes(duplicate.id) ? all : [...all, duplicate.id]));
      return;
    }
    setPeople((all) => [...all, person]);
    setParticipants((all) => (all.includes(person.id) ? all : [...all, person.id]));
  };

  const addPersonByNameOrEmail = () => {
    const raw = newPersonInput.trim();
    if (!raw) {
      setError('Enter a name, email, or phone number.');
      return;
    }
    const isEmail = /^\S+@\S+\.\S+$/.test(raw);
    const isPhone = /^[+\d][\d\s-]{6,}$/.test(raw);
    if (isEmail) {
      const email = raw.toLowerCase();
      const displayName = email.split('@')[0].replace(/[._-]+/g, ' ');
      const formattedName = displayName.replace(/\b\w/g, (c) => c.toUpperCase());
      addPerson({ id: `email:${email}`, name: formattedName || email, email });
    } else if (isPhone) {
      addPerson({ id: `phone:${raw.replace(/\s+/g, '')}`, name: raw, phone: raw });
    } else {
      const slug = raw.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      addPerson({ id: `person:${slug}-${Date.now().toString(36)}`, name: raw });
    }
    setNewPersonInput('');
    setError('');
  };

  const addContact = async () => {
    try {
      const contact = await Contact.presentPicker();
      if (!contact) return;
      const [name, emails, phones] = await Promise.all([
        contact.getFullName(),
        contact.getEmails(),
        contact.getPhones(),
      ]);
      const email = emails[0]?.address;
      const phone = phones[0]?.number;
      addPerson({
        id: `contact:${contact.id}`,
        name: name || email || phone || 'Contact',
        email,
        phone,
      });
      setError('');
    } catch {
      snackbar.show({ message: 'Could not open contacts' });
    }
  };

  const togglePayer = (id: string) => {
    const isPayer = payers.includes(id);
    setPayers((all) => (isPayer ? all.filter((item) => item !== id) : [...all, id]));
  };

  const toggleParticipant = (id: string) => {
    const isParticipant = participants.includes(id);
    setParticipants((all) =>
      isParticipant ? all.filter((item) => item !== id) : [...all, id],
    );
  };

  const submit = () => {
    if (!description.trim()) return setError('Add a description for this expense.');
    if (totalKobo <= 0) return setError('Enter an amount above ₦0.');
    if (!participants.length) return setError('Choose at least one person to split with.');
    if (!payers.length) return setError('Choose who paid for this expense.');

    const involvesOtherPerson =
      participants.some((id) => id !== 'you') || payers.some((id) => id !== 'you');
    if (!involvesOtherPerson) {
      return setError('Add and select at least one other person to share this expense with.');
    }

    if (mode === 'percentage' && !splitIsValid) {
      return setError('Percentages must add up to 100%.');
    }
    if (mode === 'shares' && !splitIsValid) {
      return setError('Enter at least one share.');
    }
    if (mode === 'unequally' && !splitIsValid) {
      return setError('Split amounts must add up to the expense total.');
    }

    const payerRows = payers.map((id) => ({
      personId: id,
      amountKobo:
        payers.length === 1
          ? totalKobo
          : Math.round((Number((contributions[id] ?? '').replace(/,/g, '')) || 0) * 100),
    }));

    const paidTotal = payerRows.reduce((sum, p) => sum + p.amountKobo, 0);
    if (payers.length > 1 && paidTotal !== totalKobo) {
      return setError(
        `Payer contributions (${formatNaira(paidTotal)}) must equal ${formatNaira(totalKobo)}.`,
      );
    }

    const shareRows = participants.map((personId, idx) => ({
      personId,
      amountKobo: distribution[idx] ?? 0,
    }));

    addExpenseToStore({
      description: description.trim(),
      category,
      totalKobo,
      splitMode: mode,
      payers: payerRows,
      shares: shareRows,
      people,
      groupId: selectedGroupId,
      groupName,
    });

    setError('');
    snackbar.show({ message: 'Expense added' });
    router.back();
  };

  return (
    <Screen
      footer={
        <View style={styles.footerActions}>
          <Button
            label={groupName ? `Group: ${groupName}` : 'Add to group'}
            variant="secondary"
            size="sm"
            icon="people"
            onPress={() => setGroupSheetOpen(true)}
          />
          <Button label="Add expense" onPress={submit} block arrow />
        </View>
      }
    >
      <View style={styles.form}>
        <TextField
          label="Bill for what"
          placeholder="Transport money, suya, groceries…"
          value={description}
          onChangeText={(v) => {
            setDescription(v);
            if (error) setError('');
          }}
          returnKeyType="next"
        />

        <TextField
          label="Total amount"
          placeholder="0.00"
          prefix="₦"
          value={amount}
          onChangeText={(v) => {
            setAmount(v.replace(/[^\d.]/g, ''));
            if (error) setError('');
          }}
          keyboardType="decimal-pad"
        />

        <View style={styles.section}>
          <Text variant="labelSm" color="textSoft">
            Category
          </Text>
          <View style={styles.categoryWrap}>
            {EXPENSE_CATEGORIES.map((cat) => {
              const active = category === cat.value;
              return (
                <Pressable
                  key={cat.value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => setCategory(cat.value)}
                  style={[styles.categoryPill, active && styles.categoryPillActive]}
                >
                  <Text variant="labelSm" color={active ? 'textOnPrimary' : 'textSoft'}>
                    {cat.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.heading}>
            <Text variant="label" color="text">
              Add people
            </Text>
            <Text variant="caption" color="textMute">
              Who is on this bill?
            </Text>
          </View>

          <View style={styles.addPerson}>
            <View style={styles.addInput}>
              <TextField
                label="Name, phone, or email"
                placeholder="e.g. Faith Andrew or faith@email.com"
                value={newPersonInput}
                onChangeText={setNewPersonInput}
                onSubmitEditing={addPersonByNameOrEmail}
                autoCapitalize="words"
                autoCorrect={false}
                returnKeyType="done"
              />
            </View>
            <Button
              label="Add"
              variant="secondary"
              size="sm"
              icon="add"
              onPress={addPersonByNameOrEmail}
              disabled={!newPersonInput.trim()}
            />
          </View>

          <Button
            label="Pick from phone contacts"
            variant="secondary"
            size="sm"
            icon="people"
            onPress={addContact}
          />
        </View>

        <View style={styles.section}>
          <View style={styles.heading}>
            <Text variant="label" color="text">
              Who paid?
            </Text>
          </View>
          <Card padding="none">
            {people.map((person, index) => {
              const selected = payers.includes(person.id);
              return (
                <View key={person.id} style={[styles.personRow, index > 0 && styles.divided]}>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    onPress={() => togglePayer(person.id)}
                    style={styles.personSelect}
                  >
                    <View style={[styles.checkbox, selected && styles.checked]}>
                      {selected ? <Icon name="check" size={14} color="textOnPrimary" /> : null}
                    </View>
                    <Text variant="body" color="text">
                      {person.name}
                    </Text>
                  </Pressable>
                  {selected && payers.length > 1 ? (
                    <TextField
                      label={`Paid by ${person.name}`}
                      accessibilityLabel={`Amount paid by ${person.name}`}
                      placeholder="0"
                      prefix="₦"
                      value={contributions[person.id] ?? ''}
                      onChangeText={(v) =>
                        setContributions((all) => ({
                          ...all,
                          [person.id]: v.replace(/[^\d.]/g, ''),
                        }))
                      }
                      keyboardType="decimal-pad"
                    />
                  ) : null}
                </View>
              );
            })}
          </Card>
          {payers.length > 1 ? (
            <Text variant="caption" color="textMute">
              Enter each payer’s contribution. Together they must equal the total.
            </Text>
          ) : null}
        </View>

        <View style={styles.section}>
          <View style={styles.heading}>
            <Text variant="label" color="text">
              Split between
            </Text>
            <Text variant="caption" color="textMute">
              Uncheck yourself if they owe the full amount
            </Text>
          </View>
          <Card padding="none">
            {people.map((person, index) => {
              const selected = participants.includes(person.id);
              const idx = participants.indexOf(person.id);
              const shareKobo = idx >= 0 ? (distribution[idx] ?? 0) : 0;
              return (
                <View key={person.id} style={[styles.personRow, index > 0 && styles.divided]}>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    onPress={() => toggleParticipant(person.id)}
                    style={styles.personSelectBetween}
                  >
                    <View style={styles.personLeft}>
                      <View style={[styles.checkbox, selected && styles.checked]}>
                        {selected ? <Icon name="check" size={14} color="textOnPrimary" /> : null}
                      </View>
                      <View style={styles.personMeta}>
                        <Text variant="body" color="text" numberOfLines={1}>
                          {person.name}
                        </Text>
                        {person.email || person.phone ? (
                          <Text variant="caption" color="textMute" numberOfLines={1}>
                            {person.email ?? person.phone}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                    {selected && totalKobo > 0 ? (
                      <Amount kobo={shareKobo} size="sm" color="textSoft" />
                    ) : null}
                  </Pressable>
                </View>
              );
            })}
          </Card>
        </View>

        <View style={styles.section}>
          <Text variant="label" color="text">
            How should bills be split?
          </Text>
          <SegmentedControl
            options={modes}
            value={mode}
            onChange={(next) => {
              setMode(next);
              setError('');
            }}
            label="Split method"
          />
          {mode !== 'equally' ? (
            <Card padding="md">
              <View style={styles.splitFields}>
                {participants.map((id) => {
                  const person = people.find((p) => p.id === id);
                  return (
                    <View key={id} style={styles.splitField}>
                      <TextField
                        label={person?.name ?? 'Person'}
                        placeholder={
                          mode === 'percentage' ? '0' : mode === 'shares' ? '1' : '0.00'
                        }
                        prefix={
                          mode === 'percentage'
                            ? undefined
                            : mode === 'shares'
                              ? undefined
                              : '₦'
                        }
                        value={values[id] ?? (mode === 'shares' ? '1' : '')}
                        onChangeText={(v) =>
                          setValues((all) => ({ ...all, [id]: v.replace(/[^\d.]/g, '') }))
                        }
                        keyboardType="decimal-pad"
                      />
                    </View>
                  );
                })}
              </View>
              <Text variant="caption" color={splitIsValid ? 'textMute' : 'due'}>
                {mode === 'percentage'
                  ? `Total: ${allocated}% (must equal 100%)`
                  : mode === 'shares'
                    ? `Total shares: ${allocated} · split proportionally`
                    : `Allocated: ${formatNaira(allocated)} of ${formatNaira(totalKobo)}`}
              </Text>
            </Card>
          ) : null}

          {participants.length > 0 && totalKobo > 0 ? (
            <Card padding="md">
              <Text variant="caption" color="textMute">
                Split preview
              </Text>
              <Text variant="bodySm" color="textSoft">
                {participants
                  .map(
                    (id, i) =>
                      `${people.find((p) => p.id === id)?.name ?? 'Person'}: ${formatNaira(distribution[i] ?? 0)}`,
                  )
                  .join('   ·   ')}
              </Text>
            </Card>
          ) : null}
        </View>

        {error ? (
          <Text variant="bodySm" color="error" accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
      </View>

      <Sheet
        open={groupSheetOpen}
        onClose={() => setGroupSheetOpen(false)}
        title="Add to group"
        description="Optional. Attach this expense to a shared expense group."
        footer={
          <Button
            label="Done"
            block
            onPress={() => {
              if (customGroupInput.trim()) {
                setSelectedGroupId(undefined);
                setGroupName(customGroupInput.trim());
                setCustomGroupInput('');
              }
              setGroupSheetOpen(false);
            }}
          />
        }
      >
        <View style={styles.sheetContent}>
          <View style={styles.categoryWrap}>
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: !groupName }}
              onPress={() => {
                setSelectedGroupId(undefined);
                setGroupName(undefined);
              }}
              style={[styles.categoryPill, !groupName && styles.categoryPillActive]}
            >
              <Text variant="labelSm" color={!groupName ? 'textOnPrimary' : 'textSoft'}>
                No group (Personal)
              </Text>
            </Pressable>
            {expenseGroups.map((eg) => {
              const active = selectedGroupId === eg.id;
              return (
                <Pressable
                  key={eg.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    setSelectedGroupId(eg.id);
                    setGroupName(eg.name);
                    setPeople((prev) => {
                      const next = [...prev];
                      for (const m of eg.members) {
                        if (!next.some((p) => p.id === m.id)) {
                          next.push({ id: m.id, name: m.name, email: m.email, phone: m.phone });
                        }
                      }
                      return next;
                    });
                    setParticipants(eg.members.map((m) => m.id));
                  }}
                  style={[styles.categoryPill, active && styles.categoryPillActive]}
                >
                  <Text variant="labelSm" color={active ? 'textOnPrimary' : 'textSoft'}>
                    {eg.name}
                  </Text>
                </Pressable>
              );
            })}
            {QUICK_GROUPS.filter((g) => !expenseGroups.some((eg) => eg.name === g)).map((g) => {
              const active = !selectedGroupId && groupName === g;
              return (
                <Pressable
                  key={g}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    setSelectedGroupId(undefined);
                    setGroupName(g);
                  }}
                  style={[styles.categoryPill, active && styles.categoryPillActive]}
                >
                  <Text variant="labelSm" color={active ? 'textOnPrimary' : 'textSoft'}>
                    {g}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <TextField
            label="Or enter a group name"
            placeholder="e.g. Field Trip, Room 4B"
            value={customGroupInput}
            onChangeText={setCustomGroupInput}
          />
        </View>
      </Sheet>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  form: { gap: t.space.xl },
  section: { gap: t.space.sm },
  heading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: t.space.xs,
  },
  categoryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: t.space.xs,
  },
  categoryPill: {
    minHeight: 40,
    paddingHorizontal: t.space.md,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: t.colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryPillActive: {
    backgroundColor: t.colors.primary,
    borderColor: t.colors.primary,
  },
  personRow: {
    paddingHorizontal: t.space.md,
    paddingVertical: t.space.sm,
    gap: t.space.sm,
  },
  divided: { borderTopWidth: 1, borderTopColor: t.colors.line },
  personSelect: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: t.size.touch,
    gap: t.space.sm,
  },
  personSelectBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: t.size.touch,
    gap: t.space.sm,
  },
  personLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.sm,
    flex: 1,
    minWidth: 0,
  },
  personMeta: {
    flex: 1,
    minWidth: 0,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 1.5,
    borderColor: t.colors.lineStrong,
    borderRadius: t.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
  addPerson: { flexDirection: 'row', alignItems: 'flex-end', gap: t.space.sm },
  addInput: { flex: 1 },
  splitFields: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
  splitField: { minWidth: '46%', flexGrow: 1 },
  footerActions: { gap: t.space.xs },
  sheetContent: { gap: t.space.md },
}));
