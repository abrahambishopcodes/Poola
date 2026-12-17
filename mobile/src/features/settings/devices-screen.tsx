import { Button, Card, Icon, ListRow, Screen, Text, useConfirm, useSnackbar } from '@/components/ui';
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { api } from '@/lib/api';
import { formatLastActive } from '@/lib/dates';

type Session = {
  id: string;
  deviceName: string | null;
  devicePlatform: 'ANDROID' | 'IOS' | 'WEB' | null;
  lastUsedAt: string;
  isCurrent: boolean;
};

const PLATFORM_LABELS = { ANDROID: 'Android', IOS: 'iOS', WEB: 'Web' };

export function DevicesScreen() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const confirm = useConfirm();
  const snackbar = useSnackbar();

  const load = useCallback(async () => {
    setBusy(true);
    try {
      setSessions(await api<Session[]>('/v1/auth/sessions'));
      setError('');
    } catch {
      setError('Could not load your devices. Try again.');
    } finally { setBusy(false); }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const logOut = async (targets: Session[]) => {
    const ok = await confirm({
      title: targets.length === 1 ? 'Log out this device?' : 'Log out other devices?',
      message: 'You will need to sign in again on the selected devices.',
      confirmLabel: 'Log out',
    });
    if (!ok) return;
    setBusy(true);
    const results = await Promise.allSettled(targets.map(session =>
      api('/v1/auth/sessions/' + session.id, { method: 'DELETE' })
    ));
    await load();
    snackbar.show({ message: results.every(r => r.status === 'fulfilled')
      ? 'Selected devices logged out' : 'Some devices could not be logged out. Check the list and retry.' });
  };

  return (
    <Screen>
      {error ? <><Text color="error">{error}</Text><Button label="Refresh devices" onPress={load} /></> : null}
      {busy ? <Text color="textSoft">Updating devices...</Text> : null}
      <Card padding="none" divided dividerInset="text">
        {sessions.map(session => (
          <ListRow
            key={session.id}
            title={session.deviceName || (session.devicePlatform ? PLATFORM_LABELS[session.devicePlatform] : 'Signed-in device')}
            subtitle={'Last active ' + formatLastActive(new Date(session.lastUsedAt))}
            leading={<Icon name="phone" color="textSoft" />}
            accessible={session.isCurrent}
            trailing={session.isCurrent
              ? <Text variant="caption" color="textMute">This device</Text>
              : <Button size="sm" variant="ghost" label="Log out" disabled={busy} onPress={() => logOut([session])} />}
          />
        ))}
      </Card>
      {sessions.some(s => s.isCurrent) && sessions.length > 1 ? (
        <Button variant="outline" block disabled={busy} label="Log out of all other devices"
          onPress={() => logOut(sessions.filter(s => !s.isCurrent))} />
      ) : null}
    </Screen>
  );
}
