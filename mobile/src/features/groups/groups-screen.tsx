import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { GroupCircleIllustration } from '@/components/illustrations/group-circle';
import { Button, Card, EmptyState, Screen, Text } from '@/components/ui';
import { formatNaira } from '@/lib/naira';
import { makeStyles } from '@/theme';
import { useGroupsStore } from './groups-store';

export function GroupsScreen() {
  const styles = useStyles();
  const groups = useGroupsStore();
  const [filter, setFilter] = useState<'all' | 'expenses' | 'contributions'>('all');
  const visible = groups.filter((group) => filter === 'all' || group.type === filter);
  return (
    <Screen footer={<Button label="Create group" icon="plus" arrow block onPress={() => router.push('/create-group')} />}>
      <View style={styles.header}><Text variant="title">Groups</Text><Text color="textSoft">Share expenses or save towards a goal together.</Text></View>
      <View style={styles.filters}>{(['all', 'expenses', 'contributions'] as const).map((item) => <Button key={item} size="sm" variant={filter === item ? 'secondary' : 'ghost'} label={item === 'all' ? 'All' : item === 'expenses' ? 'Expenses' : 'Contributions'} onPress={() => setFilter(item)} />)}</View>
      {visible.length ? visible.map((group) => <Card key={group.id} onPress={() => router.push({ pathname: '/group/[id]', params: { id: group.id } })}><View style={styles.row}><View style={styles.avatar}><Text variant="label">{group.name.slice(0, 2).toUpperCase()}</Text></View><View style={styles.copy}><Text variant="label">{group.name}</Text><Text variant="caption" color="textSoft">{group.members.length} members · {group.type === 'expenses' ? 'Expense group' : 'Contribution group'}</Text></View></View>{group.targetKobo > 0 ? <Text variant="labelSm" color="textSoft">Target {formatNaira(group.targetKobo)}</Text> : null}</Card>) : <EmptyState illustration={<GroupCircleIllustration />} title="No groups yet" body="Share costs in an expense group, or raise money together in a contribution group." />}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({ header: { gap: t.space.xs }, filters: { flexDirection: 'row', justifyContent: 'space-between', gap: t.space.xs }, row: { flexDirection: 'row', alignItems: 'center', gap: t.space.md }, avatar: { width: 44, height: 44, borderRadius: t.radius.pill, backgroundColor: t.colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }, copy: { flex: 1, gap: t.space['2xs'] } }));
