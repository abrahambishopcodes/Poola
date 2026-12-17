import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Button, Screen, Text, TextField } from '@/components/ui';
import { api } from '@/lib/api';
import { AjoDetail, ajoError, AjoFrequency, AjoMethod, naira, SchedulePreview, useAjoSubmission, watToday } from './ajo-api';
import { registerAjoPush } from './ajo-notifications';

const frequencies: AjoFrequency[] = ['DAILY', 'WEEKLY', 'BIWEEKLY', 'MONTHLY'];
const methods: AjoMethod[] = ['RANDOM', 'JOIN_ORDER', 'ORGANIZER_ASSIGNS', 'MEMBERS_PICK'];
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function CreateAjoScreen() {
  return <AjoSetup />;
}

type Edit = { ajo: AjoDetail; hands: number; close: (updated?: AjoDetail) => void };

export function AjoSetup({ edit }: { edit?: Edit }) {
  const current = edit?.ajo;
  const locked = !!current?.termsLockedAt;
  const submit = useAjoSubmission();
  const [name, setName] = useState(current?.name ?? '');
  const [amount, setAmount] = useState(current ? String(current.amountKobo / 100) : '');
  const [slots, setSlots] = useState(String(current?.slots ?? 3));
  const [organizerHands, setOrganizerHands] = useState(String(edit?.hands ?? 1));
  const [frequency, setFrequency] = useState<AjoFrequency>(current?.frequency ?? 'WEEKLY');
  const [method, setMethod] = useState<AjoMethod>(current?.numberMethod ?? 'JOIN_ORDER');
  const [startsOn, setStartsOn] = useState(current?.startsOn.slice(0, 10) ?? watToday());
  const [daysToPay, setDaysToPay] = useState(String(current?.daysToPay ?? 3));
  const [selectedDays, setSelectedDays] = useState(current?.weekdays?.length ? current.weekdays : [1, 2, 3, 4, 5, 6, 7]);
  const [preview, setPreview] = useState<SchedulePreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const terms = { name: name.trim(), amountKobo: Number(amount) * 100, slots: Number(slots), frequency, startsOn, weekdays: frequency === 'DAILY' ? selectedDays : [], daysToPay: frequency === 'DAILY' ? null : Number(daysToPay), numberMethod: method };

  const [previewFor, setPreviewFor] = useState('');
  const signature = JSON.stringify([terms, organizerHands]);
  const dateChanged = startsOn !== current?.startsOn.slice(0, 10);
  const changes = Object.fromEntries(Object.entries(terms).filter(([key, value]) =>
    key === 'startsOn' ? dateChanged : (!locked || key === 'name') &&
      JSON.stringify(current?.[key as keyof AjoDetail]) !== JSON.stringify(value)
  ));

  async function showPreview() {
    if (!name.trim()) return setError('Enter an Ajo name.');
    if (!/^\d+$/.test(amount) || Number(amount) < 100) return setError('Enter at least 100 naira in whole naira.');
    if (!Number.isInteger(Number(slots)) || Number(slots) < 3 || Number(slots) > 30) return setError('Choose 3 to 30 slots.');
    if (!/^[1-3]$/.test(organizerHands) || Number(organizerHands) > Number(slots) - 2) return setError('Choose 1 to 3 hands and leave at least two slots for other people.');
    if (Number(slots) * Number(amount) > 2_000_000) return setError('The pot cannot exceed 2,000,000 naira.');
    if (frequency === 'DAILY' ? selectedDays.length < 3 : !/^[1-6]$/.test(daysToPay)) return setError(frequency === 'DAILY' ? 'Select at least three collection days.' : 'Choose 1 to 6 days to pay.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startsOn) || !Number.isFinite(Date.parse(startsOn)) || new Date(startsOn).toISOString().slice(0, 10) !== startsOn || (dateChanged && startsOn < watToday())) return setError('Enter today or a later date as YYYY-MM-DD.');
    if (edit && !Object.keys(changes).length) return setError('Change a setting before previewing.');
    setBusy(true); setError('');
    try { setPreview(await api<SchedulePreview>('/v1/ajo/preview', { method: 'POST', body: terms })); setPreviewFor(signature); }
    catch (caught) { setError(ajoError(caught, 'Could not preview this Ajo. Check your connection and try again.')); }
    finally { setBusy(false); }
  }

  async function create() {
    setBusy(true); setError('');
    try {
      if (edit) {
        const updated = await api<AjoDetail>('/v1/ajo/' + edit.ajo.id, { method: 'PATCH', body: changes });
        edit.close(updated);
        return;
      }
      const ajo = await submit<{ id: string }>('/v1/ajo', { ...terms, organizerHands: Number(organizerHands), members: [] });
      try { await registerAjoPush(); } catch { /* Creation succeeds even if push registration is unavailable. */ }
      router.replace({ pathname: '/ajo/[id]', params: { id: ajo.id } });
    } catch (caught) { setError(ajoError(caught, 'Could not confirm the save. Check your connection and retry with the same details.')); }
    finally { setBusy(false); }
  }

  return <Screen>
    <Stack.Screen options={{ title: edit ? 'Edit setup' : 'Start an Ajo' }} />
    <Text variant="title">Set the rotation</Text>
    <TextField label="Ajo name" value={name} onChangeText={(value) => { setName(value); setPreview(null); }} maxLength={60} />
    {locked ? <Text color="textSoft">A member has joined. Only the name and start date can change.</Text> : <>
    <TextField label="Amount per hand (₦)" value={amount} onChangeText={(value) => { setAmount(value); setPreview(null); }} keyboardType="number-pad" />
    <TextField label="Number of slots" value={slots} onChangeText={(value) => { setSlots(value); setPreview(null); }} keyboardType="number-pad" />
    {!edit ? <TextField label="Your hands (1–3)" value={organizerHands} onChangeText={setOrganizerHands} keyboardType="number-pad" /> : null}
    <Text variant="label">Frequency</Text>
    {frequencies.map((item) => <Button key={item} label={item.toLowerCase()} variant={frequency === item ? 'primary' : 'secondary'} onPress={() => { setFrequency(item); setPreview(null); }} />)}
    {frequency === 'DAILY' ? <><Text variant="label">Collection days</Text>{weekdays.map((day, index) => <Button key={day} label={day} variant={selectedDays.includes(index + 1) ? 'primary' : 'secondary'} onPress={() => { setSelectedDays((previous) => previous.includes(index + 1) ? previous.filter((value) => value !== index + 1) : [...previous, index + 1].sort()); setPreview(null); }} />)}</> : <TextField label="Days to pay (1–6)" value={daysToPay} onChangeText={(value) => { setDaysToPay(value); setPreview(null); }} keyboardType="number-pad" />}
    <Text variant="label">How members get numbers</Text>
    {methods.map((item) => <Button key={item} label={item.replaceAll('_', ' ').toLowerCase()} variant={method === item ? 'primary' : 'secondary'} onPress={() => { setMethod(item); setPreview(null); }} />)}
    </>}
    <TextField label="Start date (YYYY-MM-DD)" value={startsOn} onChangeText={(value) => { setStartsOn(value); setPreview(null); }} />
    {edit && method !== current?.numberMethod ? <Text color="textSoft">Changing the number method resets existing assignments.</Text> : null}
    <Button label="Preview schedule" onPress={showPreview} loading={busy} />
    {preview && signature === previewFor ? <><Text variant="title">Pot: {naira(preview.potKobo)}</Text><Text color="textSoft">Each hand pays {naira(preview.totalPerHandKobo)} across the rotation.</Text>{preview.cycles.map((cycle) => <Text key={cycle.number}>#{cycle.number} · {cycle.opensOn} · due {cycle.dueOn}</Text>)}<Button label={edit ? "Save changes" : "Create Ajo"} onPress={create} loading={busy} /></> : null}
    {edit ? <Button label="Discard changes" disabled={busy} variant="ghost" onPress={() => edit.close()} /> : null}
    {error ? <Text color="error">{error}</Text> : null}
  </Screen>;
}
