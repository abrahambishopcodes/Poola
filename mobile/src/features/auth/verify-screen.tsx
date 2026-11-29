import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button, Screen, Text, useSnackbar } from '@/components/ui';
import { makeStyles } from '@/theme';

import { afterVerified, formatPhone, parseMode } from './auth-flow';
import { CodeInput } from './code-input';

const CODE_LENGTH = 6;
const RESEND_SECONDS = 30;

export function VerifyScreen() {
  const styles = useStyles();
  const params = useLocalSearchParams<{ mode?: string; phone?: string }>();
  const mode = parseMode(params.mode);
  const phone = params.phone ?? '';
  const snackbar = useSnackbar();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [channel, setChannel] = useState<'WhatsApp' | 'SMS'>('WhatsApp');
  const [wait, setWait] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const verify = (value: string) => {
    if (value.length < CODE_LENGTH) {
      setError('Enter all 6 digits');
      return;
    }
    // Placeholder: POST /v1/auth/otp/verify goes here; any 6 digits pass.
    afterVerified(mode);
  };

  const resend = (next: 'WhatsApp' | 'SMS') => {
    // Placeholder: POST /v1/auth/otp/request with the chosen channel.
    setChannel(next);
    setCode('');
    setError(undefined);
    setWait(RESEND_SECONDS);
    snackbar.show({ message: `New code sent by ${next}` });
  };

  return (
    <Screen footer={<Button label="Verify" block disabled={code.length < CODE_LENGTH} onPress={() => verify(code)} />}>
      <Stack.Screen options={{ title: '' }} />
      <View style={styles.copy}>
        <Text variant="headline" accessibilityRole="header">
          Enter the code
        </Text>
        <Text variant="body" color="textSoft">
          We sent a 6-digit code by {channel} to {formatPhone(phone)}.
        </Text>
      </View>

      <CodeInput
        value={code}
        length={CODE_LENGTH}
        error={error}
        onChange={(next) => {
          setCode(next);
          setError(undefined);
          if (next.length === CODE_LENGTH) verify(next);
        }}
      />

      <View style={styles.resend}>
        {wait > 0 ? (
          <Text variant="bodySm" color="textMute">
            Didn’t get it? You can resend in 0:{String(wait).padStart(2, '0')}
          </Text>
        ) : (
          <>
            <Button label="Resend on WhatsApp" variant="ghost" size="sm" onPress={() => resend('WhatsApp')} />
            <Button label="Send by SMS instead" variant="ghost" size="sm" onPress={() => resend('SMS')} />
          </>
        )}
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  copy: { gap: t.space.xs },
  resend: { alignItems: 'flex-start', gap: t.space['2xs'] },
}));
