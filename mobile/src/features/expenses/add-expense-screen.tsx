import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Card, Icon, Screen, SegmentedControl, Text, TextField, useSnackbar } from '@/components/ui';
import { makeStyles } from '@/theme';

type SplitMode = 'equally' | 'percentage' | 'shares' | 'unequally' | 'custom';
type Person = { id: string; name: string };
const modes: { value: SplitMode; label: string }[] = [
  { value: 'equally', label: 'Equal' },
  { value: 'percentage', label: '%' },
  { value: 'shares', label: 'Shares' },
  { value: 'unequally', label: 'Unequal' },
  { value: 'custom', label: 'Custom' },
];
const initialPeople: Person[] = [{ id: 'you', name: 'You' }];

export function AddExpenseScreen() {
  const styles = useStyles();
  const snackbar = useSnackbar();
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [people, setPeople] = useState(initialPeople);
  const [newPerson, setNewPerson] = useState('');
  const [participants, setParticipants] = useState<string[]>(['you']);
  const [payers, setPayers] = useState<string[]>(['you']);
  const [contributions, setContributions] = useState<Record<string, string>>({});
  const [mode, setMode] = useState<SplitMode>('equally');
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  const totalKobo = Math.round((Number(amount.replace(',', '.')) || 0) * 100);
  const rawValues = participants.map((id) => Number(values[id]) || 0);
  const inputValues = mode === 'custom' || mode === 'unequally'
    ? rawValues.map((value) => Math.round(value * 100))
    : rawValues;
  const allocated = mode === 'equally'
    ? totalKobo
    : mode === 'percentage'
      ? inputValues.reduce((sum, n) => sum + n, 0)
      : mode === 'shares'
        ? inputValues.reduce((sum, n) => sum + n, 0)
        : inputValues.reduce((sum, n) => sum + n, 0);
  const splitIsValid = mode === 'equally' || (mode === 'percentage'
    ? allocated === 100
    : mode === 'shares'
      ? allocated > 0
      : allocated === totalKobo);

  const distribution = useMemo(() => {
    if (!participants.length || !totalKobo) return [];
    if (mode === 'equally') {
      const base = Math.floor(totalKobo / participants.length);
      return participants.map((_, i) => base + (i < totalKobo % participants.length ? 1 : 0));
    }
    if (mode === 'percentage') return rawValues.map((n) => Math.round(totalKobo * n / 100));
    if (mode === 'shares') {
      const shares = rawValues.reduce((sum, n) => sum + n, 0);
      return rawValues.map((n) => Math.round(totalKobo * n / shares));
    }
    return inputValues;
  }, [inputValues, mode, participants, rawValues, totalKobo]);

  const addPerson = () => {
    const name = newPerson.trim();
    if (!name || people.some((p) => p.name.toLowerCase() === name.toLowerCase())) return;
    const person = { id: `${Date.now()}`, name };
    setPeople((all) => [...all, person]);
    setParticipants((all) => [...all, person.id]);
    setNewPerson('');
  };

  const toggle = (ids: string[], setIds: (ids: string[]) => void, id: string) => {
    setIds(ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]);
  };

  const submit = () => {
    if (!description.trim()) return setError('Add a description for this expense.');
    if (totalKobo <= 0) return setError('Enter an amount above ₦0.');
    if (!participants.length) return setError('Choose at least one person to split with.');
    if (!payers.length) return setError('Choose who paid for this expense.');
    if (mode === 'percentage' && !splitIsValid) return setError('Percentages must add up to 100%.');
    if (mode === 'shares' && !splitIsValid) return setError('Enter at least one share.');
    if ((mode === 'custom' || mode === 'unequally') && !splitIsValid) return setError('Split amounts must add up to the expense total.');
    const paid = payers.reduce((sum, id) => sum + (id === payers[0] && payers.length === 1
      ? totalKobo
      : Math.round((Number(contributions[id]) || 0) * 100)), 0);
    if (payers.length > 1 && paid !== totalKobo) return setError('Payer contributions must add up to the expense total.');
    setError('');
    snackbar.show({ message: 'Expense added' });
    router.back();
  };

  return (
    <Screen footer={<Button label="Add expense" onPress={submit} block arrow />}>
      <View style={styles.form}>
        <TextField label="Description" placeholder="What was this expense for?" value={description} onChangeText={setDescription} returnKeyType="next" />
        <TextField label="Total amount" placeholder="0.00" prefix="₦" value={amount} onChangeText={(v) => setAmount(v.replace(/[^\d.]/g, ''))} keyboardType="decimal-pad" />

        <View style={styles.section}>
          <View style={styles.heading}>
            <Text variant="label" color="text">Who paid?</Text>
            <Text variant="caption" color="textMute">Select one or more</Text>
          </View>
          <Card padding="none">
            {people.map((person, index) => {
              const selected = payers.includes(person.id);
              return (
                <View key={person.id} style={[styles.personRow, index > 0 && styles.divided]}>
                  <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected }} onPress={() => toggle(payers, setPayers, person.id)} style={styles.personSelect}>
                    <View style={[styles.checkbox, selected && styles.checked]}>{selected ? <Icon name="check" size={14} color="textOnPrimary" /> : null}</View>
                    <Text variant="body" color="text">{person.name}{person.id === 'you' ? ' · default' : ''}</Text>
                  </Pressable>
                  {selected && payers.length > 1 ? <TextField label={`Paid by ${person.name}`} accessibilityLabel={`Amount paid by ${person.name}`} placeholder="0" prefix="₦" value={contributions[person.id] ?? ''} onChangeText={(v) => setContributions((all) => ({ ...all, [person.id]: v.replace(/[^\d.]/g, '') }))} keyboardType="decimal-pad" /> : null}
                </View>
              );
            })}
          </Card>
          {payers.length > 1 ? <Text variant="caption" color="textMute">Enter each person’s contribution. Together they should equal the total.</Text> : null}
        </View>

        <View style={styles.section}>
          <Text variant="label" color="text">Split with</Text>
          <Card padding="none">
            {people.map((person, index) => {
              const selected = participants.includes(person.id);
              return (
                <View key={person.id} style={[styles.personRow, index > 0 && styles.divided]}>
                  <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected }} onPress={() => toggle(participants, setParticipants, person.id)} style={styles.personSelect}>
                    <View style={[styles.checkbox, selected && styles.checked]}>{selected ? <Icon name="check" size={14} color="textOnPrimary" /> : null}</View>
                    <Text variant="body" color="text">{person.name}</Text>
                  </Pressable>
                </View>
              );
            })}
          </Card>
          <View style={styles.addPerson}>
            <View style={styles.addInput}><TextField label="Add a person" placeholder="Name" value={newPerson} onChangeText={setNewPerson} onSubmitEditing={addPerson} returnKeyType="done" /></View>
            <Button label="Add" variant="secondary" size="sm" onPress={addPerson} disabled={!newPerson.trim()} />
          </View>
        </View>

        <View style={styles.section}>
          <Text variant="label" color="text">How should it be split?</Text>
          <SegmentedControl options={modes} value={mode} onChange={(next) => { setMode(next); setError(''); }} label="Split method" />
          {mode !== 'equally' ? (
            <Card padding="md">
              <View style={styles.splitFields}>
                {participants.map((id) => {
                  const person = people.find((p) => p.id === id);
                  return <View key={id} style={styles.splitField}>
                    <TextField label={person?.name ?? 'Person'} placeholder={mode === 'percentage' ? '0' : mode === 'shares' ? '1' : '0.00'} prefix={mode === 'percentage' ? undefined : mode === 'shares' ? undefined : '₦'} value={values[id] ?? (mode === 'shares' ? '1' : '')} onChangeText={(v) => setValues((all) => ({ ...all, [id]: v.replace(/[^\d.]/g, '') }))} keyboardType="decimal-pad" />
                  </View>;
                })}
              </View>
              <Text variant="caption" color={splitIsValid ? 'textMute' : 'due'}>
                {mode === 'percentage' ? `Total: ${allocated}% (must equal 100%)` : mode === 'shares' ? 'Enter the number of shares for each person.' : `Allocated: ₦${(allocated / 100).toLocaleString()} of ₦${(totalKobo / 100).toLocaleString()}`}
              </Text>
            </Card>
          ) : null}
          {participants.length && totalKobo > 0 ? <Text variant="bodySm" color="textSoft">{people.filter((p) => participants.includes(p.id)).map((p, i) => `${p.name}: ₦${((distribution[i] ?? 0) / 100).toLocaleString()}`).join('   ·   ')}</Text> : null}
        </View>
        {error ? <Text variant="bodySm" color="error" accessibilityRole="alert">{error}</Text> : null}
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  form: { gap: t.space.xl },
  section: { gap: t.space.sm },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  personRow: { paddingHorizontal: t.space.md, paddingVertical: t.space.sm, gap: t.space.sm },
  divided: { borderTopWidth: 1, borderTopColor: t.colors.line },
  personSelect: { flexDirection: 'row', alignItems: 'center', minHeight: t.size.touch, gap: t.space.sm },
  checkbox: { width: 22, height: 22, borderWidth: 1.5, borderColor: t.colors.lineStrong, borderRadius: t.radius.sm, alignItems: 'center', justifyContent: 'center' },
  checked: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
  addPerson: { flexDirection: 'row', alignItems: 'flex-end', gap: t.space.sm },
  addInput: { flex: 1 },
  splitFields: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
  splitField: { minWidth: '46%', flexGrow: 1 },
}));
