import { api, getProfile } from '@/lib/api';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Fragment, useCallback, useRef, useState } from 'react';
import { Button, Screen, Text, TextField } from '@/components/ui';
import { AjoDetail, CycleDetail, Me, naira, newRequestKey } from './ajo-api';

type Account = { bankName: string; accountName: string; accountNumber: string; amountKobo?: number };

export function AjoCycleScreen() {
  const { id, number } = useLocalSearchParams<{ id: string; number: string }>();
  const [ajo, setAjo] = useState<AjoDetail | null>(null);
  const [cycle, setCycle] = useState<CycleDetail | null>(null);
  const [me, setMe] = useState<Me | null>(null);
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
  useFocusEffect(useCallback(() => { let active = true; void reload().catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : 'Could not load cycle'); }); return () => { active = false; accountRequest.current++; setAccount(null); setReference(''); setRejectReason(''); setRejectId(''); }; }, [reload]));

  async function showAccount(endpoint: 'pay-in' | 'payout-account') {
    const request = ++accountRequest.current;
    setError('');
    try {
      const result = await api<Account>('/v1/ajo/' + id + '/cycles/' + number + '/' + endpoint);
      if (request === accountRequest.current) setAccount(result);
    } catch (caught) {
      if (request === accountRequest.current) setError(caught instanceof Error ? caught.message : 'Could not load account');
    }
  }

  async function act(work: () => Promise<unknown>) {
    setBusy(true); setError('');
    try { await work(); accountRequest.current++; setAccount(null); await reload(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Action failed'); }
    finally { setBusy(false); }
  }

  if (!ajo || !cycle || !me) return <Screen><Stack.Screen options={{ title: 'Cycle' }} /><Text>{error || 'Loading cycle…'}</Text></Screen>;
  const organizer = ajo.organizerId === me.id;
  const ownMember = ajo.members?.find((member) => member.personId === me.personId);
  const own = cycle.contributions.find((entry) => entry.memberId === ownMember?.id);
  const ownPaid = own?.payments.some((payment) => payment.state === 'CONFIRMED');
  const ownPending = own?.payments.some((payment) => payment.state === 'PENDING');
  const recipient = cycle.recipient?.id === ownMember?.id;
  const confirmedIn = cycle.contributions.reduce((sum, item) => sum + (item.payments.some((payment) => payment.state === 'CONFIRMED') ? item.amountKobo : 0), 0);
  const paidOut = cycle.payouts.filter((payout) => ['CONFIRMED', 'PENDING'].includes(payout.state)).reduce((sum, payout) => sum + payout.amountKobo, 0);
  const availableToSend = Math.max(0, confirmedIn - paidOut);

  return <Screen>
    <Stack.Screen options={{ title: 'Cycle ' + number }} />
    <Text variant="headline">Cycle {number}</Text>
    <Text color="textSoft">{cycle.opensOn?.slice(0, 10) ?? 'Upcoming'} · due {cycle.dueOn?.slice(0, 10) ?? 'TBA'}</Text>
    <Text variant="title">{cycle.recipient?.displayName ?? 'Recipient pending'} collects</Text>
    <Text>{naira(confirmedIn)} confirmed in · {naira(paidOut)} sent or pending out</Text>
    {own && cycle.openedAt && ['ACTIVE', 'COMPLETED'].includes(ajo.status) && !organizer && !ownPaid && !ownPending ? <>
      <Text variant="title">Pay {naira(own.amountKobo)}</Text>
      {!account ? <Button label="Show organizer’s verified account" onPress={() => void showAccount('pay-in')} /> : <><Text selectable>{account.bankName} · {account.accountName} · {account.accountNumber}</Text><TextField label="Transfer reference (optional)" value={reference} onChangeText={setReference} /><Button label="I've paid" loading={busy} onPress={() => void act(async () => { await api('/v1/ajo/contributions/' + own.id + '/payments', { method: 'POST', body: { method: 'TRANSFER', reference: reference || undefined }, idempotencyKey: newRequestKey() }); setReference(''); })} /></>}
    </> : null}
    {ownPending ? <Text color="textSoft">Waiting for the organizer to confirm your payment.</Text> : null}
    {own?.payments.find((payment) => payment.state === 'REJECTED')?.rejectReason ? <Text color="error">Rejected: {own.payments.find((payment) => payment.state === 'REJECTED')?.rejectReason}</Text> : null}
    <Text variant="title">Contributions</Text>
    {cycle.contributions.map((item) => <Text key={item.id}>{item.member.displayName} · {naira(item.amountKobo)} · {item.payments.find((payment) => ['PENDING', 'CONFIRMED'].includes(payment.state))?.state ?? 'DUE'}</Text>)}
    {organizer ? cycle.contributions.flatMap((item) => item.payments.filter((payment) => payment.state === 'PENDING').map((payment) => <Fragment key={payment.id}><Text>{item.member.displayName} says they paid {naira(item.amountKobo)}</Text><Button label="Confirm payment" loading={busy} onPress={() => void act(() => api('/v1/ajo/payments/' + payment.id + '/confirm', { method: 'POST' }))} /><Button label="Reject payment" variant="secondary" onPress={() => setRejectId(payment.id)} /></Fragment>)) : null}
    {rejectId ? <><TextField label="Why was it rejected?" value={rejectReason} onChangeText={setRejectReason} /><Button label="Send rejection" disabled={!rejectReason.trim()} onPress={() => void act(async () => { await api('/v1/ajo/payments/' + rejectId + '/reject', { method: 'POST', body: { reason: rejectReason } }); setRejectId(''); setRejectReason(''); })} /></> : null}
    {organizer && cycle.openedAt && ajo.status === 'ACTIVE' && paidOut < ajo.amountKobo * ajo.slots ? <>
      <Text variant="title">Pay the recipient</Text>
      {!account ? <Button label="Show recipient account" onPress={() => void showAccount('payout-account')} /> : <Text selectable>{account.bankName} · {account.accountName} · {account.accountNumber}</Text>}
      <TextField label={'Amount sent in naira (up to ' + naira(availableToSend) + ' confirmed)'} value={payoutAmount} onChangeText={setPayoutAmount} keyboardType="number-pad" />
      <Button label="I've paid out" loading={busy} disabled={!Number(payoutAmount) || Number(payoutAmount) * 100 > ajo.slots * ajo.amountKobo - paidOut} onPress={() => void act(async () => { await api('/v1/ajo/' + id + '/cycles/' + number + '/payouts', { method: 'POST', body: { method: 'TRANSFER', amountKobo: Number(payoutAmount) * 100 }, idempotencyKey: newRequestKey() }); setPayoutAmount(''); })} />
    </> : null}
    <Text variant="title">Payouts</Text>
    {cycle.payouts.map((payout) => <Fragment key={payout.id}><Text>{naira(payout.amountKobo)} · {payout.state}</Text>{recipient && payout.state === 'PENDING' ? <><Button label="I received it" onPress={() => void act(() => api('/v1/ajo/payouts/' + payout.id + '/confirm', { method: 'POST' }))} /><Button label="I didn't receive it" variant="secondary" onPress={() => void act(() => api('/v1/ajo/payouts/' + payout.id + '/reject', { method: 'POST', body: {} }))} /></> : null}</Fragment>)}
    {error ? <Text color="error" accessibilityLiveRegion="polite">{error}</Text> : null}
  </Screen>;
}
