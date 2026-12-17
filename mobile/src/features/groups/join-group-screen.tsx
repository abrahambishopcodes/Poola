import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Screen, Text, TextField, useSnackbar } from '@/components/ui';
import { upsertPersonInStore } from '@/features/expenses/expenses-store';
import { makeStyles } from '@/theme';

import {
  createMemberDraftFromInput,
  joinGroupByInviteCode,
  useGroupsStore,
} from './groups-store';

export function JoinGroupScreen() {
  const styles = useStyles();
  const snackbar = useSnackbar();
  const { inviteCode } = useLocalSearchParams<{ inviteCode?: string }>();
  const groups = useGroupsStore();
  const group = useMemo(
    () => groups.find((item) => item.inviteCode.toLowerCase() === inviteCode?.toLowerCase()),
    [groups, inviteCode],
  );
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [error, setError] = useState('');

  const join = () => {
    if (!group || !inviteCode) return;
    const memberName = name.trim();
    if (!memberName) {
      setError('Enter your name.');
      return;
    }
    if (memberName.length > 60) {
      setError('Name must be 60 characters or fewer.');
      return;
    }
    const address = createMemberDraftFromInput(contact.trim());
    if (!address.email && !address.phone) {
      setError('Enter a valid phone number or email address.');
      return;
    }

    const member = { ...address, name: memberName };
    const result = joinGroupByInviteCode(inviteCode, member);
    if (!result.ok || !result.groupId) {
      setError(result.error ?? 'Could not join this group.');
      return;
    }
    upsertPersonInStore(member);
    snackbar.show({ message: `You joined ${group.name}` });
    router.replace({ pathname: '/group/[id]', params: { id: result.groupId } });
  };

  const isLocked =
    group?.type === 'contributions' &&
    group.contributionMode === 'fixed_target' &&
    group.locked;
  const isFull = !!group?.intendedMemberCount && group.members.length >= group.intendedMemberCount;

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Join group' }} />
      <View style={styles.content}>
        {group ? (
          <Card padding="lg">
            <View style={styles.cardContent}>
              <Text variant="title">Join {group.name}</Text>
              <Text variant="bodySm" color="textSoft">
                {group.type === 'contributions' ? 'Savings group' : 'Expense group'}
                {group.type === 'contributions' && group.intendedMemberCount
                  ? ` · ${group.members.length} of ${group.intendedMemberCount} members joined`
                  : ''}
              </Text>
            </View>
          </Card>
        ) : null}

        {!group ? (
          <Card padding="lg">
            <Text variant="body">This invite is unavailable on this device.</Text>
          </Card>
        ) : isLocked ? (
          <Card padding="lg">
            <Text variant="body">This group’s member list is locked. New members can’t join.</Text>
          </Card>
        ) : isFull ? (
          <Card padding="lg">
            <Text variant="body">This group has reached its intended member count.</Text>
          </Card>
        ) : (
          <>
            <TextField
              label="Your name"
              placeholder="Enter your name"
              value={name}
              onChangeText={(value) => {
                setName(value);
                setError('');
              }}
              autoCapitalize="words"
              returnKeyType="next"
            />
            <TextField
              label="Phone number or email"
              placeholder="Required to join"
              value={contact}
              onChangeText={(value) => {
                setContact(value);
                setError('');
              }}
              autoCapitalize="none"
              returnKeyType="done"
            />
            {error ? (
              <Text variant="bodySm" color="error" accessibilityRole="alert">
                {error}
              </Text>
            ) : null}
            <Button label="Join group" block arrow onPress={join} />
          </>
        )}
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.space.md, padding: t.space.md },
  cardContent: { gap: t.space.xs },
}));
