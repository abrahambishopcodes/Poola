import { registerAjoPush } from './ajo-notifications';
import { AjoPotIllustration } from '@/components/illustrations/ajo-pot';
import { Button, Card, EmptyState, Screen, Text } from '@/components/ui';
import { api } from '@/lib/api';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { actionLabel, AjoAction, AjoSummary, naira } from './ajo-api';

export function AjoScreen() {
  const [ajos, setAjos] = useState<AjoSummary[] | null>(null);
  const [actions, setActions] = useState<AjoAction[]>([]);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useFocusEffect(useCallback(() => {
    let active = true;
    setError('');
    setActions([]);
    if (retry > 0) setAjos(null);
    void api<AjoSummary[]>('/v1/ajo').then(async items => {
      if (!active) return;
      setAjos(items);
      // Restore an existing grant after sign-in without interrupting the list.
      void registerAjoPush(false).catch(() => undefined);
      if (!items.some(item => item.status === 'ACTIVE')) return;
      try {
        const home = await api<{ ajo: AjoAction[] }>('/v1/home');
        if (active) setActions(home.ajo);
      } catch {
        if (active) setError('Next actions are unavailable. Open an Ajo to check its cycles.');
      }
    }).catch(caught => {
      if (!active) return;
      setAjos(null);
      if (caught?.status === 401) router.replace('/onboarding');
      else setError('Could not load your Ajo list. Check your connection.');
    });
    return () => { active = false; };
  }, [retry]));
  return (
    <Screen>
      <Text variant="headline">Ajo</Text>
      <Button label="Start an Ajo" onPress={() => router.push('/ajo/new')} />
      <Button label="Activity" variant="secondary" onPress={() => router.push('/ajo/activity')} />
      {error ? <>
        <Text color="error" accessibilityLiveRegion="polite">{error}</Text>
        <Button label="Try again" variant="secondary" onPress={() => setRetry(value => value + 1)} />
      </> : null}
      {!ajos && !error ? <Text color="textSoft">Loading your Ajo...</Text> : null}
      {ajos?.length === 0 ? <EmptyState
        illustration={<AjoPotIllustration />}
        title="No Ajo yet"
        body="Everyone pays each cycle, and one number collects the whole pot."
      /> : ajos?.map(ajo => {
        const next = actions.find(item => item.id === ajo.id);
        return <Card key={ajo.id} style={{ gap: 12 }}>
          <Text variant="title">{ajo.name}</Text>
          <Text color="textSoft">{naira(ajo.amountKobo)} per hand · {ajo.status.toLowerCase()}</Text>
          {next?.number ? <Button label={actionLabel(next)} onPress={() => router.push({
            pathname: '/ajo/[id]/cycle/[number]', params: { id: ajo.id, number: String(next.number) },
          })} /> : null}
          <Button label="View Ajo" variant="secondary" onPress={() => router.push({ pathname: '/ajo/[id]', params: { id: ajo.id } })} />
        </Card>;
      })}
    </Screen>
  );
}
