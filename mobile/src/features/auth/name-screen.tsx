import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Screen, Text, TextField } from '@/components/ui';
import { makeStyles } from '@/theme';

import { parseMode } from './auth-flow';

export function NameScreen() {
  const styles = useStyles();
  const mode = parseMode(useLocalSearchParams().mode);
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const ready = first.trim().length > 0 && last.trim().length > 0;

  // Placeholder: PATCH /v1/users/me goes here.
  const submit = () => {
    if (ready) router.push({ pathname: '/auth/bank', params: { mode } });
  };

  return (
    <Screen footer={<Button label="Continue" arrow block disabled={!ready} onPress={submit} />}>
      <Stack.Screen options={{ title: '' }} />
      <View style={styles.copy}>
        <Text variant="headline" accessibilityRole="header">
          What’s your name?
        </Text>
        <Text variant="body" color="textSoft">
          This is how people see you on expenses, groups and ajo.
        </Text>
      </View>
      <View style={styles.fields}>
        <TextField
          label="First name"
          value={first}
          onChangeText={setFirst}
          autoFocus
          autoCapitalize="words"
          autoComplete="given-name"
          textContentType="givenName"
          returnKeyType="next"
        />
        <TextField
          label="Last name"
          value={last}
          onChangeText={setLast}
          autoCapitalize="words"
          autoComplete="family-name"
          textContentType="familyName"
          returnKeyType="done"
          onSubmitEditing={submit}
        />
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  copy: { gap: t.space.xs },
  fields: { gap: t.space.md },
}));
