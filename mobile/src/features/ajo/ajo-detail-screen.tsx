import { AjoSetup } from './create-ajo-screen';
import { api, getProfile } from '@/lib/api';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Button, Screen, Text, TextField } from '@/components/ui';
import { AjoDetail, ajoError, Me, naira, watToday } from './ajo-api';
import { registerAjoPush } from './ajo-notifications';

export function AjoDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [ajo, setAjo] = useState<AjoDetail | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [inviteName, setInviteName] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [hands, setHands] = useState('1');
  const [selected, setSelected] = useState<number[]>([]);
  const [targetMemberId, setTargetMemberId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reportReason, setReportReason] = useState<'NO_PAYOUT' | 'PAYMENT_REJECTED' | 'SUSPECTED_SCAM' | 'HARASSMENT' | 'OTHER' | null>(null);
  const [reportDetails, setReportDetails] = useState('');
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');

  const reload = useCallback(async () => {
    const [detail, user] = await Promise.all([api<AjoDetail>('/v1/ajo/' + id), getProfile()]);
    setAjo(detail); setMe(user); setSelected([]); setTargetMemberId(null); setError('');
  }, [id]);
  useFocusEffect(useCallback(() => { let active = true; void reload().catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : 'Could not load Ajo'); }); return () => { active = false; }; }, [reload]));

  async function act(work: () => Promise<unknown>, refresh = true) {
    setBusy(true); setError(''); setNotice('');
    try {
      await work();
      if (refresh) await reload().catch(() => setError('Saved. Refresh to see the latest details.'));
    }
    catch (caught) { setError(ajoError(caught, 'Could not confirm the change. Refresh before trying again.')); }
    finally { setBusy(false); }
  }

  const retry = <Button label="Refresh Ajo" variant="secondary" loading={busy} onPress={() => void act(reload, false)} />;
  if (!ajo) return <Screen><Stack.Screen options={{ title: 'Ajo' }} /><Text>{error || 'Loading Ajo…'}</Text>{error ? retry : null}</Screen>;
  const mine = ajo.members?.find((member) => member.personId === me?.personId);
  const organizer = ajo.organizerId === me?.id;
  if (editing && organizer && mine && ajo.status === 'SETUP') return <AjoSetup edit={{
    ajo, hands: mine.hands, close: updated => {
      if (updated) { setAjo(updated); setSelected([]); setTargetMemberId(null); setNotice('Setup saved.'); }
      setEditing(false);
    },
  }} />;
  const invitedHands = ajo.invitedHands ?? 1;
  const numberTarget = ajo.numberMethod === 'MEMBERS_PICK' ? mine : ajo.members?.find(member => member.id === targetMemberId);
  const selectionLimit = numberTarget ? numberTarget.hands - (ajo.cycles?.filter(cycle => cycle.recipientId === numberTarget.id).length ?? 0) : 0;
  const assigned = ajo.cycles?.filter((cycle) => cycle.recipientId === mine?.id).length ?? 0;
  const available = ajo.cycles?.filter((cycle) => !cycle.recipientId).map((cycle) => cycle.number) ?? [];
  const canPick = ajo.status === 'SETUP' && ajo.numberMethod === 'MEMBERS_PICK' && mine && assigned < mine.hands;

  return <Screen>
    <Stack.Screen options={{ title: ajo.name }} />
    <Text variant="headline">{ajo.name}</Text>
    <Text color="textSoft">{ajo.status} · {ajo.slots} hands · {naira(ajo.amountKobo)} each cycle</Text>
    {notice ? <Text accessibilityLiveRegion="polite">{notice}</Text> : null}
    {organizer && mine && ajo.status === 'SETUP' ? <>
      {ajo.startsOn.slice(0, 10) < watToday() ? <Text color="error">The start date has passed. Choose a new date to start.</Text> : null}
      <Button label="Edit setup" variant="secondary" onPress={() => { setEditing(true); setError(''); setNotice(''); }} />
    </> : null}
    {numberTarget?.numberDeadline ? <Text color="textSoft">Choose by {new Date(numberTarget.numberDeadline).toLocaleString()} or numbers will be assigned automatically.</Text> : null}
    {ajo.invited ? <>
      <Text variant="title">You’re invited</Text>
      <Text>Pay the organizer for every hand each cycle, even on your turn. The organizer pays the recipient outside Poola. Poola records payments but does not hold, guarantee, or recover this money. Join only with people you trust.</Text>
      <Text>Starts {String(ajo.terms?.startsOn ?? ajo.startsOn)} · {ajo.frequency.toLowerCase()}</Text>
      <Text>{invitedHands} {invitedHands === 1 ? 'hand' : 'hands'} at {naira(ajo.amountKobo * invitedHands)} per cycle</Text>
      <Text>{ajo.slots} cycles for a total of {naira(ajo.slots * ajo.amountKobo * invitedHands)}</Text>
      {Array.isArray(ajo.terms?.weekdays) && ajo.terms.weekdays.length ? <Text>Collection days: {ajo.terms.weekdays.map(day => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][day - 1]).join(', ')}</Text> : null}
      <Text>Numbers by {ajo.numberMethod.toLowerCase().replaceAll('_', ' ')}. {ajo.terms?.daysToPay ? String(ajo.terms.daysToPay) + ' days to pay.' : 'Pay on each collection day.'}</Text>
      {!me?.payoutAccount ? <Button label="Verify bank account" onPress={() => router.push('/onboarding')} /> : null}
      {ajo.status !== 'SETUP' ? <Text color="error">This invitation is no longer open.</Text> : null}
      <Button label="Accept terms and join" disabled={!me?.payoutAccount || ajo.status !== 'SETUP'} loading={busy} onPress={() => void act(async () => { await api('/v1/ajo/' + id + '/join', { method: 'POST' }); try { await registerAjoPush(); } catch { /* Joining still succeeds if push registration is unavailable. */ } })} />
      <Button label="Decline" variant="secondary" onPress={() => void act(async () => { await api('/v1/ajo/' + id + '/decline', { method: 'POST' }); router.replace('/ajo'); }, false)} />
    </> : <>
      <Text variant="title">Numbers</Text>
      {ajo.cycles?.map((cycle) => <Button key={cycle.number} label={'#' + cycle.number + ' · ' + (ajo.members?.find((member) => member.id === cycle.recipientId)?.displayName ?? 'Available') + ' · ' + (cycle.opensOn?.slice(0, 10) ?? 'Schedule pending')} variant="secondary" onPress={() => router.push({ pathname: '/ajo/[id]/cycle/[number]', params: { id, number: String(cycle.number) } })} />)}
      {canPick ? <><Text variant="label">Choose {mine.hands - assigned} number(s)</Text>{available.map((number) => <Button key={number} label={'#' + number} disabled={busy || (!selected.includes(number) && selected.length >= selectionLimit)} variant={selected.includes(number) ? 'primary' : 'secondary'} onPress={() => setSelected((previous) => previous.includes(number) ? previous.filter((item) => item !== number) : [...previous, number])} />)}<Button label="Save number choice" loading={busy} disabled={!selected.length} onPress={() => void act(async () => { await api('/v1/ajo/' + id + '/members/' + mine.id + '/numbers', { method: 'PUT', body: { numbers: selected } }); setSelected([]); })} /></> : null}
      {organizer && ajo.status === 'SETUP' && ajo.numberMethod === 'ORGANIZER_ASSIGNS' ? <>
        <Text variant="title">Assign numbers</Text>
        {ajo.members?.filter((member) => member.status === 'JOINED' && (ajo.cycles?.filter((cycle) => cycle.recipientId === member.id).length ?? 0) < member.hands).map((member) => <Button key={member.id} label={member.displayName} variant={targetMemberId === member.id ? 'primary' : 'secondary'} onPress={() => { setTargetMemberId(member.id); setSelected([]); }} />)}
        {targetMemberId ? <>{available.map((number) => <Button key={number} label={'#' + number} disabled={busy || (!selected.includes(number) && selected.length >= selectionLimit)} variant={selected.includes(number) ? 'primary' : 'secondary'} onPress={() => setSelected((previous) => previous.includes(number) ? previous.filter((item) => item !== number) : [...previous, number])} />)}<Button label="Assign selected numbers" loading={busy} disabled={!selected.length} onPress={() => void act(async () => { await api('/v1/ajo/' + id + '/members/' + targetMemberId + '/numbers', { method: 'PUT', body: { numbers: selected } }); setSelected([]); setTargetMemberId(null); })} /></> : null}
      </> : null}
      {organizer && ajo.status === 'SETUP' ? <>
        <Text variant="title">Invite someone</Text>
        <TextField label="Name" value={inviteName} onChangeText={setInviteName} />
        <TextField label="Phone number" value={invitePhone} onChangeText={setInvitePhone} keyboardType="phone-pad" />
        <TextField label="Hands (1–3)" value={hands} onChangeText={setHands} keyboardType="number-pad" />
        <Button label="Send invitation" loading={busy} disabled={!inviteName.trim() || !invitePhone.trim() || !/^[1-3]$/.test(hands)} onPress={() => void act(async () => { await api('/v1/ajo/' + id + '/members', { method: 'POST', body: { name: inviteName, phone: invitePhone, hands: Number(hands) } }); setNotice('Invitation saved for ' + inviteName.trim() + '.'); setInviteName(''); setInvitePhone(''); setHands('1'); })} />
      </> : null}
      <Text variant="title">Members</Text>
      {ajo.members?.map((member) => <View key={member.id}><Text>{member.displayName} · {member.hands} hand{member.hands === 1 ? '' : 's'} · {member.status}</Text>{organizer && ajo.status === 'SETUP' && member.status === 'INVITED' ? <Button label={'Remove ' + member.displayName} variant="secondary" onPress={() => void act(() => api('/v1/ajo/' + id + '/members/' + member.id, { method: 'DELETE' }))} /> : null}</View>)}
      {mine && !organizer && ajo.status === 'SETUP' ? <Button label="Leave Ajo" variant="danger" onPress={() => void act(async () => { await api('/v1/ajo/' + id + '/leave', { method: 'POST' }); router.replace('/ajo'); }, false)} /> : null}
      {organizer && ajo.status === 'SETUP' ? <Button label="Cancel Ajo" variant="danger" onPress={() => void act(async () => { await api('/v1/ajo/' + id + '/cancel', { method: 'POST' }); router.replace('/ajo'); }, false)} /> : null}
    </>}
    {error ? <><Text color="error" accessibilityLiveRegion="polite">{error}</Text>{retry}</> : null}
    {!organizer ? <>
      <Text variant="title">Need help?</Text>
      {!reportReason ? <Button label="Report this Ajo" variant="secondary" onPress={() => setReportReason('OTHER')} /> : <>
        {(['NO_PAYOUT', 'PAYMENT_REJECTED', 'SUSPECTED_SCAM', 'HARASSMENT', 'OTHER'] as const).map((reason) => <Button key={reason} label={reason.replaceAll('_', ' ').toLowerCase()} variant={reportReason === reason ? 'primary' : 'secondary'} onPress={() => setReportReason(reason)} />)}
        <TextField label="What happened? (optional)" value={reportDetails} onChangeText={setReportDetails} multiline />
        <Button label="Send report" loading={busy} onPress={() => void act(async () => { await api('/v1/ajo/' + id + '/report', { method: 'POST', body: { reason: reportReason, details: reportDetails || undefined } }); setReportReason(null); setReportDetails(''); setNotice('Report sent.'); })} />
      </>}
    </> : null}
  </Screen>;
}
