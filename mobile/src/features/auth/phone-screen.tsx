import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Screen, Text, TextField } from '@/components/ui';
import { makeStyles } from '@/theme';

import { isValidPhone, normalizePhone, parseMode } from './auth-flow';

const COPY = {
  signup: { title: 'Your WhatsApp number', body: 'We’ll send a 6-digit code to this number on WhatsApp.' },
  login: { title: 'Welcome back', body: 'Enter the WhatsApp number on your account and we’ll send you a code.' },
  google: {
    title: 'Add your WhatsApp number',
    body: 'Everyone on Poola has a verified number, so people can find and pay you.',
  },
} as const;

export function PhoneScreen() {
  const styles = useStyles();
  const mode = parseMode(useLocalSearchParams().mode);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string>();
  const local = normalizePhone(value);

  const submit = () => {
    if (!isValidPhone(local)) {
      setError('Enter an 11-digit Nigerian number, like 0803 123 4567');
      return;
    }
    // Placeholder: POST /v1/auth/otp/request goes here.
    router.push({ pathname: '/auth/verify', params: { mode, phone: local } });
  };

  return (
    <Screen
      footer={<Button label="Send code" arrow block disabled={local.length < 10} onPress={submit} />}
    >
      <Stack.Screen options={{ title: '' }} />
      <View style={styles.copy}>
        <Text variant="headline" accessibilityRole="header">
          {COPY[mode].title}
        </Text>
        <Text variant="body" color="textSoft">
          {COPY[mode].body}
        </Text>
      </View>
      <TextField
        label="WhatsApp number"
        prefix="+234"
        placeholder="803 123 4567"
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        autoComplete="tel"
        autoFocus
        maxLength={14}
        value={value}
        onChangeText={(text) => {
          setValue(text);
          setError(undefined);
        }}
        onSubmitEditing={submit}
        error={error}
        hint="Nigerian numbers only for now."
      />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  copy: { gap: t.space.xs },
}));
