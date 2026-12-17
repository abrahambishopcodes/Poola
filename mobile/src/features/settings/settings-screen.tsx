import { naira } from '@/features/ajo/ajo-api';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import {
  Button,
  Card,
  Icon,
  ListRow,
  Screen,
  SegmentedControl,
  Text,
  useConfirm,
  type SegmentedOption,
} from '@/components/ui';
import { setDefaultTone, useProfile, type ReminderTone } from '@/features/profile/profile-store';
import { api, setTokens } from '@/lib/api';
import {
  applySchemePreference,
  makeStyles,
  useSchemePreference,
  type SchemePreference,
} from '@/theme';

type Obligation = {
  id: string; name: string; status: string; organizer: boolean;
  hands: number; numbers: number[]; unpaidKobo: number; pendingKobo: number;
};

const TONE_OPTIONS: readonly SegmentedOption<ReminderTone>[] = [
  { value: 'FRIENDLY', label: 'Friendly' },
  { value: 'NEUTRAL', label: 'Neutral' },
  { value: 'FIRM', label: 'Firm' },
  { value: 'PIDGIN', label: 'Pidgin' },
];

const APPEARANCE_OPTIONS: readonly SegmentedOption<SchemePreference>[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

// TODO: replace with the sample copy from the original PRD appendix
const TONE_EXAMPLES: Record<ReminderTone, string> = {
  FRIENDLY: 'Hi Tobi, just a gentle reminder about the ₦2,500 for suya. Whenever you can.',
  NEUTRAL: 'Tobi, ₦2,500 for suya is due.',
  FIRM: 'Tobi, ₦2,500 for suya is overdue. Please settle it today.',
  PIDGIN: 'Tobi, abeg no forget the ₦2,500 for suya. Thank you.',
};

/** The settings hub: reminders, appearance, notifications, devices, about, delete. */
export function SettingsScreen() {
  const styles = useStyles();
  const profile = useProfile();
  const schemePreference = useSchemePreference();
  const confirm = useConfirm();
  const version = Constants.expoConfig?.version ?? '—';

  const [preview, setPreview] = useState<Obligation[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const deleteAccount = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await api<{ ajos: Obligation[] }>('/v1/users/me/deletion-preview');
      if (result.ajos.length && JSON.stringify(result.ajos) !== JSON.stringify(preview)) {
        setPreview(result.ajos);
        return;
      }
      const ok = await confirm({
        title: 'Delete your account?',
        message: "This removes your personal details and sign-ins. Shared records remain. This can't be undone." +
          (result.ajos.length ? ' Your open Ajos as organizer will be cancelled. Deletion does not settle unpaid contributions.' : ''),
        confirmLabel: 'Delete account',
        destructive: true,
      });
      if (!ok) return;
      await api('/v1/users/me', { method: 'DELETE', body: { confirm: true } });
      await setTokens(null);
      router.replace('/');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not check or delete your account. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Section title="Default reminder tone">
        <Text variant="bodySm" color="textSoft">
          How Poola words reminders when someone owes you. You can change it per reminder later.
        </Text>
        <SegmentedControl
          label="Default reminder tone"
          options={TONE_OPTIONS}
          value={profile.defaultTone}
          onChange={setDefaultTone}
        />
        <Card padding="md">
          <Text variant="body">{TONE_EXAMPLES[profile.defaultTone]}</Text>
        </Card>
      </Section>

      <Section title="Appearance">
        {/* TODO: persist preference once storage exists */}
        <SegmentedControl
          label="Appearance"
          options={APPEARANCE_OPTIONS}
          value={schemePreference}
          onChange={applySchemePreference}
        />
      </Section>

      <Section title="Notifications and devices">
        <Card padding="none" divided dividerInset="text">
          <ListRow
            title="Notifications"
            subtitle="Ajo invites, due dates, payments"
            leading={<Icon name="bell" color="textSoft" />}
            chevron
            onPress={() => router.push('/settings/notifications')}
          />
          <ListRow
            title="Devices"
            subtitle="Where you're signed in"
            leading={<Icon name="phone" color="textSoft" />}
            chevron
            onPress={() => router.push('/settings/devices')}
          />
        </Card>
      </Section>

      <Section title="About">
        {/* TODO: Terms, Privacy, Contact support once links are final */}
        <Card padding="none" divided dividerInset="text">
          <ListRow
            title="Version"
            trailing={
              <Text variant="bodySm" color="textMute">
                {version}
              </Text>
            }
          />
        </Card>
      </Section>

      <View style={styles.actions}>
        {preview ? <>
          <Text variant="title">Before deleting your account</Text>
          {preview.map(item => (
            <Card key={item.id}>
              <Text variant="label">{item.name}</Text>
              <Text>{item.hands} {item.hands === 1 ? 'hand' : 'hands'}{item.numbers.length ? ' · Numbers ' + item.numbers.join(', ') : ''}</Text>
              {item.unpaidKobo > 0 ? <Text color="error">{naira(item.unpaidKobo)} unpaid</Text> : null}
              {item.pendingKobo > 0 ? <Text>{naira(item.pendingKobo)} awaiting confirmation</Text> : null}
              <Text color="textSoft">{item.organizer && item.status !== 'COMPLETED'
                ? 'This Ajo will be cancelled and members notified.'
                : item.status === 'SETUP' ? 'Your hands and numbers will be released.'
                : 'Your name will be hidden. Your numbers and payment history will remain.'}</Text>
            </Card>
          ))}
          <Button label="Keep my account" variant="secondary" disabled={busy} onPress={() => setPreview(null)} />
        </> : null}
        {error ? <Text color="error" accessibilityLiveRegion="polite">{error}</Text> : null}
        <Button variant="danger" block loading={busy} label={preview ? 'Continue to deletion' : 'Delete account'} onPress={deleteAccount} />
      </View>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <Text variant="labelSm" color="textSoft" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  section: { gap: t.space.sm },
  actions: { paddingTop: t.space.xs },
}));
