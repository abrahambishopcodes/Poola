import { Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Button, Screen, Text } from '@/components/ui';
import { api } from '@/lib/api';

type Notification = { id: string; type: string; data: { action?: string; ajoId?: string }; createdAt: string; readAt: string | null };

export function AjoActivityScreen() {
  const [items, setItems] = useState<Notification[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => { setItems(await api<Notification[]>('/v1/notifications')); }, []);
  useFocusEffect(useCallback(() => { void load().catch((caught) => setError(caught instanceof Error ? caught.message : 'Could not load activity')); }, [load]));
  return <Screen>
    <Stack.Screen options={{ title: 'Ajo activity' }} />
    <Text variant="headline">Activity</Text>
    {items?.length === 0 ? <Text color="textSoft">No Ajo updates yet.</Text> : null}
    {items?.map((item) => <Button key={item.id} label={(item.data.action ?? item.type).replaceAll('_', ' ').toLowerCase() + (item.readAt ? '' : ' · new')} variant="secondary" onPress={() => void api('/v1/notifications/' + item.id + '/read', { method: 'POST' }).then(load).catch((caught) => setError(caught instanceof Error ? caught.message : 'Could not mark read'))} />)}
    {error ? <Text color="error">{error}</Text> : null}
  </Screen>;
}
