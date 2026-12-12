import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share, View } from 'react-native';

import { Button, Card, Screen, Text, TextField, useSnackbar } from '@/components/ui';
import { formatNaira } from '@/lib/naira';
import { makeStyles } from '@/theme';
import { addGroupMember, getGroup } from './groups-store';

export function GroupDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const group = getGroup(id);
  const styles = useStyles();
  const snackbar = useSnackbar();
  const [person, setPerson] = useState('');
  if (!group) return <Screen><Text>Group not found.</Text><Button label="Back to groups" onPress={() => router.replace('/(tabs)/groups')} /></Screen>;

  const invite = async () => {
    try { await Share.share({ message: `Join ${group.name} on Poola: poola://join/${group.inviteCode}` }); }
    catch { snackbar.show({ message: 'Could not open sharing' }); }
  };
  const add = () => {
    const name = person.trim();
    if (!name) return;
    if (group.members.length >= group.memberLimit) return snackbar.show({ message: 'This group has reached its member limit' });
    addGroupMember(group.id, { id: `member_${Date.now()}`, name });
    setPerson('');
  };

  return (
    <Screen footer={group.type === 'expenses' ? <Button label="Log group expense" icon="add" block arrow onPress={() => router.push({ pathname: '/add-expense', params: { groupName: group.name } })} /> : undefined}>
      <View style={styles.content}>
        <Text variant="title">{group.name}</Text>
        <Text color="textSoft">{group.type === 'expenses' ? 'Expense group' : 'Contribution group'} · {group.members.length}/{group.memberLimit} members</Text>
        {group.description ? <Card><Text>{group.description}</Text></Card> : null}
        {group.targetKobo ? <Card><Text variant="labelSm" color="textSoft">Target</Text><Text variant="amount">{formatNaira(group.targetKobo)}</Text>{group.type === 'contributions' ? <Text color="textSoft">About {formatNaira(group.perPersonKobo)} per person</Text> : null}{group.dueDate ? <Text color="textSoft">Due {new Date(group.dueDate).toLocaleDateString()}</Text> : null}</Card> : null}
        <Text variant="titleSm">Members</Text>
        <Card padding="none">{group.members.map((member) => <View key={member.id} style={styles.member}><Text>{member.name}</Text><Text variant="caption" color="textSoft">{member.id === 'you' ? 'Creator' : 'Member'}</Text></View>)}</Card>
        <TextField label="Add a member" placeholder="Name, email or phone" value={person} onChangeText={setPerson} onSubmitEditing={add} />
        <Button label="Add person" variant="secondary" onPress={add} />
        <Button label="Invite with link" icon="share" onPress={invite} />
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({ content: { gap: t.space.md }, member: { minHeight: t.size.row, paddingHorizontal: t.space.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' } }));
