import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Screen, Button, Text, TextField } from '@/components/ui';
import { api, setTokens } from '@/lib/api';

type Challenge = { challengeId: string; expiresIn: number; resendAfter: number };
type Session = { accessToken: string; refreshToken: string };

export function PhoneSignInScreen() {
  const [phone, setPhone] = useState('');
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function requestCode() {
    setBusy(true); setError('');
    try { setChallenge(await api<Challenge>('/v1/auth/otp/request', { method: 'POST', body: { phone }, public: true })); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not send a code'); }
    finally { setBusy(false); }
  }

  async function verify() {
    if (!challenge) return;
    setBusy(true); setError('');
    try {
      const session = await api<Session>('/v1/auth/otp/verify', { method: 'POST', body: { phone, challengeId: challenge.challengeId, code }, public: true });
      await setTokens(session);
      router.replace('/onboarding');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not verify the code'); }
    finally { setBusy(false); }
  }

  return <Screen>
    <Stack.Screen options={{ title: 'Sign in' }} />
    <Text variant="title">Continue with your phone</Text>
    <Text color="textSoft">We’ll send a code to your Nigerian phone number.</Text>
    <TextField label="Phone number" keyboardType="phone-pad" autoComplete="tel" value={phone} onChangeText={setPhone} editable={!challenge && !busy} placeholder="08012345678" />
    {challenge ? <>
      <TextField label="6-digit code" keyboardType="number-pad" value={code} onChangeText={setCode} maxLength={6} placeholder="000000" />
      <Button label="Verify and continue" onPress={verify} loading={busy} disabled={code.length !== 6} />
      <Button label="Change phone number" variant="ghost" onPress={() => { setChallenge(null); setCode(''); }} />
    </> : <Button label="Send code" onPress={requestCode} loading={busy} disabled={phone.trim().length < 10} />}
    {error ? <Text color="error" accessibilityLiveRegion="polite">{error}</Text> : null}
  </Screen>;
}
