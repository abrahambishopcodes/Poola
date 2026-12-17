import { api, getProfile, setTokens } from '@/lib/api';
import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button, Screen, Text, TextField } from '@/components/ui';

type Me = { firstName: string | null; lastName: string | null; status: string; payoutAccount: { bankName: string; accountLast4: string } | null };
type Bank = { code: string; name: string };
type Resolution = { bankCode: string; accountName: string; bankName: string; accountNumber: string };

export function OnboardingScreen() {
  const [me, setMe] = useState<Me | null>(null);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [bankSearch, setBankSearch] = useState('');
  const [bank, setBank] = useState<Bank | null>(null);
  const [accountNumber, setAccountNumber] = useState('');
  const [resolution, setResolution] = useState<Resolution | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    void getProfile().then((user) => {
      if (user.firstName && user.lastName && !user.payoutAccount) void api<Bank[]>('/v1/banks').then(setBanks).catch(() => setError('Could not load banks'));
      setMe(user); setFirstName(user.firstName ?? ''); setLastName(user.lastName ?? '');
    }).catch((caught) => setError(caught instanceof Error ? caught.message : 'Could not load your account'));
  }, []);

  async function saveName() {
    setBusy(true); setError('');
    try {
      await api('/v1/users/me', { method: 'PATCH', body: { firstName, lastName } });
      setMe(await getProfile());
      setBanks(await api<Bank[]>('/v1/banks'));
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not save your name'); }
    finally { setBusy(false); }
  }

  async function resolve() {
    if (!bank) return;
    setBusy(true); setError('');
    try {
      const result = await api<{ resolved: true; accountName: string; bankName: string; bankCode: string } | { resolved: false; accessToken: string; refreshToken: string }>('/v1/users/me/payout-account/resolve', { method: 'POST', body: { bankCode: bank.code, accountNumber } });
      if (!result.resolved) {
        await setTokens({ accessToken: result.accessToken, refreshToken: result.refreshToken });
        setError('Bank verification is unavailable. Please try again later.');
        return;
      }
      setResolution({ ...result, accountNumber });
    }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not verify this account'); }
    finally { setBusy(false); }
  }

  async function saveAccount() {
    if (!resolution) return;
    setBusy(true); setError('');
    try {
      const { bankCode, accountNumber, accountName } = resolution;
      const { accessToken, refreshToken } = await api<{ accessToken: string; refreshToken: string }>('/v1/users/me/payout-account', { method: 'PUT', body: { bankCode, accountNumber, accountName } });
      await setTokens({ accessToken, refreshToken });
      router.replace('/ajo');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not save this account'); }
    finally { setBusy(false); }
  }

  if (!me) return <Screen><Stack.Screen options={{ title: 'Set up your account' }} /><Text>{error || 'Loading your account…'}</Text></Screen>;
  if (me.payoutAccount) return <Screen><Stack.Screen options={{ title: 'Set up your account' }} /><Text variant="title">Account ready</Text><Text>{me.payoutAccount.bankName} •••• {me.payoutAccount.accountLast4}</Text><Button label="Continue to Ajo" onPress={() => router.replace('/ajo')} /></Screen>;

  const needsName = !me.firstName || !me.lastName;
  return <Screen>
    <Stack.Screen options={{ title: 'Set up your account' }} />
    <Text variant="title">{needsName ? 'What should we call you?' : 'Add your verified bank account'}</Text>
    {needsName ? <>
      <TextField label="First name" value={firstName} onChangeText={setFirstName} autoComplete="given-name" />
      <TextField label="Last name" value={lastName} onChangeText={setLastName} autoComplete="family-name" />
      <Button label="Save name" onPress={saveName} loading={busy} disabled={!firstName.trim() || !lastName.trim()} />
    </> : <>
      <Text color="textSoft">Ajo members pay the organizer, who pays the recipient. Both transfers happen outside Poola. We verify your account name before you join.</Text>
      {bank ? <View><Text variant="label">Bank: {bank.name}</Text><Button label="Change bank" variant="ghost" onPress={() => { setBank(null); setResolution(null); }} /></View> : <>
        <TextField label="Find your bank" value={bankSearch} onChangeText={setBankSearch} placeholder="Search bank name" />
        {banks.filter((item) => item.name.toLowerCase().includes(bankSearch.toLowerCase())).slice(0, 12).map((item) => <Button key={item.code} label={item.name} variant="secondary" onPress={() => setBank(item)} />)}
      </>}
      {bank ? <TextField label="10-digit account number" value={accountNumber} onChangeText={(value) => { setAccountNumber(value); setResolution(null); }} keyboardType="number-pad" maxLength={10} /> : null}
      {bank && accountNumber.length === 10 && !resolution ? <Button label="Verify account name" onPress={resolve} loading={busy} /> : null}
      {resolution ? <><Text variant="label">{resolution.accountName}</Text><Text color="textSoft">{resolution.bankName} •••• {resolution.accountNumber.slice(-4)}</Text><Button label="This is my account" onPress={saveAccount} loading={busy} /></> : null}
    </>}
    {error ? <Text color="error" accessibilityLiveRegion="polite">{error}</Text> : null}
  </Screen>;
}
