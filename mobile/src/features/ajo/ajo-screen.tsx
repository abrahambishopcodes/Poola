import { AjoPotIllustration } from '@/components/illustrations/ajo-pot';
import { Button, EmptyState, Screen, Text } from '@/components/ui';
import { api } from '@/lib/api';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AjoSummary, naira } from './ajo-api';

export function AjoScreen() {
  const [ajos, setAjos] = useState<AjoSummary[] | null>(null);
  const [error, setError] = useState('');
  useFocusEffect(useCallback(() => {
    let active = true;
    void api<AjoSummary[]>('/v1/ajo').then((items) => { if (active) { setAjos(items); setError(''); } }).catch((caught) => {
      if (!active) return;
      if (caught?.status === 401) router.replace('/onboarding');
      else setError(caught instanceof Error ? caught.message : 'Could not load Ajo');
    });
    return () => { active = false; };
  }, []));
  return (
    <Screen>
      <Text variant="headline">Ajo</Text>
      <Button label="Start an Ajo" onPress={() => router.push('/ajo/new')} />
      <Button label="Activity" variant="secondary" onPress={() => router.push('/ajo/activity')} />
      {error ? <Text color="error">{error}</Text> : null}
      {ajos === null ? <Text color="textSoft">Loading your Ajo…</Text> : ajos.length === 0 ? <EmptyState
        illustration={<AjoPotIllustration />}
        title="No ajo yet"
        body="Everyone pays each cycle, and one number collects the whole pot."
      /> : ajos.map((ajo) => <Button key={ajo.id} label={ajo.name + ' · ' + naira(ajo.amountKobo) + ' · ' + ajo.status} variant="secondary" onPress={() => router.push({ pathname: '/ajo/[id]', params: { id: ajo.id } })} />)}
    </Screen>
  );
}
