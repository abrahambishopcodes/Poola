import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Button, Screen, Text, TextField } from '@/components/ui';
import { api } from '@/lib/api';
import { AjoFrequency, AjoMethod, naira, newRequestKey, SchedulePreview } from './ajo-api';
import { registerAjoPush } from './ajo-notifications';

const frequencies: AjoFrequency[] = ['DAILY', 'WEEKLY', 'BIWEEKLY', 'MONTHLY'];
const methods: AjoMethod[] = ['RANDOM', 'JOIN_ORDER', 'ORGANIZER_ASSIGNS', 'MEMBERS_PICK'];
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function CreateAjoScreen() {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [slots, setSlots] = useState('3');
  const [organizerHands, setOrganizerHands] = useState('1');
  const [frequency, setFrequency] = useState<AjoFrequency>('WEEKLY');
  const [method, setMethod] = useState<AjoMethod>('JOIN_ORDER');
  const [startsOn, setStartsOn] = useState(new Date().toISOString().slice(0, 10));
  const [daysToPay, setDaysToPay] = useState('3');
  const [selectedDays, setSelectedDays] = useState([1, 2, 3, 4, 5, 6, 7]);
  const [preview, setPreview] = useState<SchedulePreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const terms = { name, amountKobo: Number(amount) * 100, slots: Number(slots), frequency, startsOn, weekdays: frequency === 'DAILY' ? selectedDays : [], daysToPay: frequency === 'DAILY' ? null : Number(daysToPay), numberMethod: method };

  async function showPreview() {
    setBusy(true); setError('');
    try { setPreview(await api<SchedulePreview>('/v1/ajo/preview', { method: 'POST', body: terms })); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not preview this Ajo'); }
    finally { setBusy(false); }
  }

  async function create() {
    setBusy(true); setError('');
    try {
      const ajo = await api<{ id: string }>('/v1/ajo', { method: 'POST', body: { ...terms, organizerHands: Number(organizerHands), members: [] }, idempotencyKey: newRequestKey() });
      try { await registerAjoPush(); } catch { /* Creation succeeds even if push registration is unavailable. */ }
      router.replace({ pathname: '/ajo/[id]', params: { id: ajo.id } });
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not create this Ajo'); }
    finally { setBusy(false); }
  }

  return <Screen>
    <Stack.Screen options={{ title: 'Start an Ajo' }} />
    <Text variant="title">Set the rotation</Text>
    <TextField label="Ajo name" value={name} onChangeText={(value) => { setName(value); setPreview(null); }} maxLength={60} />
    <TextField label="Amount per hand (₦)" value={amount} onChangeText={(value) => { setAmount(value); setPreview(null); }} keyboardType="number-pad" />
    <TextField label="Number of slots" value={slots} onChangeText={(value) => { setSlots(value); setPreview(null); }} keyboardType="number-pad" />
    <TextField label="Your hands (1–3)" value={organizerHands} onChangeText={setOrganizerHands} keyboardType="number-pad" />
    <Text variant="label">Frequency</Text>
    {frequencies.map((item) => <Button key={item} label={item.toLowerCase()} variant={frequency === item ? 'primary' : 'secondary'} onPress={() => { setFrequency(item); setPreview(null); }} />)}
    {frequency === 'DAILY' ? <><Text variant="label">Collection days</Text>{weekdays.map((day, index) => <Button key={day} label={day} variant={selectedDays.includes(index + 1) ? 'primary' : 'secondary'} onPress={() => { setSelectedDays((previous) => previous.includes(index + 1) ? previous.filter((value) => value !== index + 1) : [...previous, index + 1].sort()); setPreview(null); }} />)}</> : <TextField label="Days to pay (1–6)" value={daysToPay} onChangeText={(value) => { setDaysToPay(value); setPreview(null); }} keyboardType="number-pad" />}
    <TextField label="Start date (YYYY-MM-DD)" value={startsOn} onChangeText={(value) => { setStartsOn(value); setPreview(null); }} />
    <Text variant="label">How members get numbers</Text>
    {methods.map((item) => <Button key={item} label={item.replaceAll('_', ' ').toLowerCase()} variant={method === item ? 'primary' : 'secondary'} onPress={() => { setMethod(item); setPreview(null); }} />)}
    <Button label="Preview schedule" onPress={showPreview} loading={busy} />
    {preview ? <><Text variant="title">Pot: {naira(preview.potKobo)}</Text><Text color="textSoft">Each hand pays {naira(preview.totalPerHandKobo)} across the rotation.</Text>{preview.cycles.map((cycle) => <Text key={cycle.number}>#{cycle.number} · {cycle.opensOn} · due {cycle.dueOn}</Text>)}<Button label="Create Ajo" onPress={create} loading={busy} /></> : null}
    {error ? <Text color="error">{error}</Text> : null}
  </Screen>;
}
