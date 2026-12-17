import { api, getProfile } from '@/lib/api';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Fragment, useCallback, useRef, useState } from 'react';
import { Button, Screen, Text, TextField } from '@/components/ui';
import { AjoDetail, CycleDetail, Me, naira, ajoError, useAjoSubmission, watToday } from './ajo-api';

type Account = { bankName: string; accountName: string; accountNumber: string; amountKobo?: number };

export function AjoCycleScreen() {
  const { id, number } = useLocalSearchParams<{ id: string; number: string }>();
  const [ajo, setAjo] = useState<AjoDetail | null>(null);
  const [cycle, setCycle] = useState<CycleDetail | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const submit = useAjoSubmission();
  const working = useRef(false);
  const [payoutRejectId, setPayoutRejectId] = useState('');
  const [payoutReason, setPayoutReason] = useState('');
  const accountRequest = useRef(0);
  const [account, setAccount] = useState<Account | null>(null);
  const [reference, setReference] = useState('');
  const [rejectId, setRejectId] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [payoutAmount, setPayoutAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    const [ajoDetail, cycleDetail, user] = await Promise.all([
      api<AjoDetail>('/v1/ajo/' + id), api<CycleDetail>('/v1/ajo/' + id + '/cycles/' + number), getProfile(),
    ]);
    setAjo(ajoDetail); setCycle(cycleDetail); setMe(user);
  }, [id, number]);
  useFocusEffect(useCallback(() => { let active = true; void reload().catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : 'Could not load cycle'); }); return () => { active = false; accountRequest.current++; setAccount(null); setReference(''); setRejectReason(''); setRejectId(''); setPayoutRejectId(''); setPayoutReason(''); }; }, [reload]));

  async function showAccount(endpoint: 'pay-in' | 'payout-account') {
    const request = ++accountRequest.current;
    setError('');
    try {
      const result = await api<Account>('/v1/ajo/' + id + '/cycles/' + number + '/' + endpoint);
      if (request === accountRequest.current) setAccount(result);
    } catch (caught) {
      if (request === accountRequest.current) setError(ajoError(caught, 'Could not load bank details. Check your connection and try again.'));
    }
  }

  async function refresh() {
    accountRequest.current++;
    setAccount(null);
    setBusy(true);
    try {
      await reload();
      setError('');
      setRejectId('');
      setPayoutRejectId('');
    } catch (caught) {
      setError(ajoError(caught, 'Could not refresh this cycle. Check your connection.'));
    } finally { setBusy(false); }
  }

  async function act(work: () => Promise<unknown>) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError('');
    try {
      await work();
      accountRequest.current++;
      setAccount(null);
      try { await reload(); }
      catch {
        setCycle(null);
        setError('Saved. Refresh this cycle to see the updated records.');
      }
    } catch (caught) {
      setError(ajoError(caught, 'Could not confirm the update. Refresh before retrying. Do not transfer again.'));
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  const retry = <Button label="Refresh cycle" variant="secondary" loading={busy} onPress={refresh} />;
  if (!ajo || !cycle || !me) return <Screen><Stack.Screen options={{ title: 'Cycle' }} /><Text>{error || 'Loading cycle…'}</Text>{error ? retry : null}</Screen>;
  const organizer = ajo.organizerId === me.id;
  const ownMember = ajo.members?.find((member) => member.personId === me.personId);
  const own = cycle.contributions.find((entry) => entry.memberId === ownMember?.id);
  const ownPaid = own?.payments.some((payment) => payment.state === 'CONFIRMED');
  const ownPending = own?.payments.some((payment) => payment.state === 'PENDING');
  const recipient = cycle.recipient?.id === ownMember?.id;
  const confirmedIn = cycle.contributions.reduce((sum, item) => sum + (item.payments.some((payment) => payment.state === 'CONFIRMED') ? item.amountKobo : 0), 0);
  const paidOut = cycle.payouts.filter((payout) => ['CONFIRMED', 'PENDING'].includes(payout.state)).reduce((sum, payout) => sum + payout.amountKobo, 0);
  const availableToSend = Math.max(0, confirmedIn - paidOut);

  const remaining = ajo.slots * ajo.amountKobo - paidOut;
  const unpaid = cycle.contributions.filter(item => !item.payments.some(p => p.state === 'CONFIRMED'));
  const late = !!cycle.dueOn && cycle.dueOn.slice(0, 10) < watToday();
  const lateAmount = unpaid.filter(item => !item.payments.some(p => p.state === 'PENDING')).reduce((sum, item) => sum + item.amountKobo, 0);
  const kobo = Math.round(Number(payoutAmount) * 100);
  const validAmount = /^\d+(?:\.\d{1,2})?$/.test(payoutAmount) && kobo > 0 && kobo <= remaining;
  return <Screen>
    <Stack.Screen options={{ title: 'Cycle ' + number }} />
    <Text variant="headline">Cycle {number}</Text>
    <Text color="textSoft">{cycle.opensOn?.slice(0, 10) ?? 'Upcoming'} · due {cycle.dueOn?.slice(0, 10) ?? 'TBA'}</Text>
    <Text variant="title">{cycle.recipient?.displayName ?? 'Recipient pending'} collects</Text>
    <Text>{naira(confirmedIn)} confirmed in · {naira(paidOut)} sent or pending out</Text>
    {cycle.openedAt && remaining > 0 ? <Text>{naira(remaining)} left to pay out. {unpaid.length} contributions unconfirmed.</Text> : null}
    {late && lateAmount > 0 ? <Text color="error">{naira(lateAmount)} overdue</Text> : null}
    {own && cycle.openedAt && ['ACTIVE', 'COMPLETED'].includes(ajo.status) && !organizer && !ownPaid && !ownPending ? <>
      <Text variant="title">Pay {naira(own.amountKobo)}</Text>
      {!account ? <Button label="Show organizer’s verified account" onPress={() => void showAccount('pay-in')} /> : <><Text selectable>{account.bankName} · {account.accountName} · {account.accountNumber}</Text><TextField label="Transfer reference (optional)" value={reference} onChangeText={setReference} /><Button label="I've paid" loading={busy} onPress={() => void act(async () => { await submit('/v1/ajo/contributions/' + own.id + '/payments', { method: 'TRANSFER', reference: reference.trim() || undefined }); setReference(''); })} /></>}
    </> : null}
    {ownPending ? <Text color="textSoft">Waiting for the organizer to confirm your payment.</Text> : null}
    {own?.payments[0]?.state === 'REJECTED' ? <Text color="error">Rejected: {own.payments[0].rejectReason}. Check the transfer before submitting again.</Text> : null}
    {own?.payments[0]?.state === 'REVERSED' ? <Text color="error">Confirmation reversed. Check with the organizer before paying again.</Text> : null}
    <Text variant="title">Contributions</Text>
    {cycle.contributions.map((item) => <Text key={item.id}>{item.member.displayName} · {naira(item.amountKobo)} · {item.payments.find((payment) => ['PENDING', 'CONFIRMED'].includes(payment.state))?.state ?? (late ? 'LATE' : 'DUE')}</Text>)}
    {organizer && ajo.status !== 'CANCELLED' ? cycle.contributions.flatMap((item) => item.payments.filter((payment) => payment.state === 'PENDING').map((payment) => <Fragment key={payment.id}><Text>{item.member.displayName} says they paid {naira(item.amountKobo)}</Text><Button label="Confirm payment" loading={busy} onPress={() => void act(() => api('/v1/ajo/payments/' + payment.id + '/confirm', { method: 'POST' }))} /><Button label="Reject payment" variant="secondary" onPress={() => setRejectId(payment.id)} /></Fragment>)) : null}
    {rejectId ? <><TextField label="Why was it rejected?" value={rejectReason} onChangeText={setRejectReason} /><Button label="Send rejection" disabled={!rejectReason.trim()} onPress={() => void act(async () => { await api('/v1/ajo/payments/' + rejectId + '/reject', { method: 'POST', body: { reason: rejectReason } }); setRejectId(''); setRejectReason(''); })} /></> : null}
    {organizer && cycle.openedAt && ajo.status === 'ACTIVE' && paidOut < ajo.amountKobo * ajo.slots ? <>
      <Text variant="title">Pay the recipient</Text>
      {!account ? <Button label="Show recipient account" onPress={() => void showAccount('payout-account')} /> : <Text selectable>{account.bankName} · {account.accountName} · {account.accountNumber}</Text>}
      <TextField label={'Amount sent in naira (up to ' + naira(availableToSend) + ' confirmed)'} value={payoutAmount} onChangeText={setPayoutAmount} keyboardType="number-pad" />
      {payoutAmount && !validAmount ? <Text color="error">Enter a positive amount up to {naira(remaining)}, with at most two decimal places.</Text> : null}
      <Button label="I've paid out" loading={busy} disabled={!validAmount} onPress={() => void act(async () => { await submit('/v1/ajo/' + id + '/cycles/' + number + '/payouts', { method: 'TRANSFER', amountKobo: kobo }); setPayoutAmount(''); })} />
    </> : null}
    <Text variant="title">Payouts</Text>
    {cycle.payouts.map(payout => <Fragment key={payout.id}>
      <Text>{naira(payout.amountKobo)} · {payout.state}</Text>
      {payout.state === 'REJECTED' && payout.rejectReason ? <Text color="error">{payout.rejectReason}</Text> : null}
      {recipient && payout.state === 'PENDING' && ajo.status === 'ACTIVE' ? <>
        <Button label="I received it" loading={busy} onPress={() => void act(() => api('/v1/ajo/payouts/' + payout.id + '/confirm', { method: 'POST' }))} />
        {payoutRejectId === payout.id ? <>
          <TextField label="What went wrong? (optional)" value={payoutReason} onChangeText={setPayoutReason} maxLength={500} />
          <Button label="Report missing payout" loading={busy} onPress={() => void act(async () => {
            await api('/v1/ajo/payouts/' + payout.id + '/reject', { method: 'POST', body: { reason: payoutReason.trim() || undefined } });
            setPayoutRejectId('');
            setPayoutReason('');
          })} />
          <Button label="Cancel" variant="ghost" onPress={() => setPayoutRejectId('')} />
        </> : <Button label="I didn't receive it" variant="secondary" onPress={() => { setPayoutReason(''); setPayoutRejectId(payout.id); }} />}
      </> : null}
    </Fragment>)}
    {error ? <><Text color="error" accessibilityLiveRegion="polite">{error}</Text>{retry}</> : null}
  </Screen>;
}
