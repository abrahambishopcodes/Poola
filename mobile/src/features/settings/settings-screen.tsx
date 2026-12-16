import Constants from 'expo-constants';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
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

  const deleteAccount = async () => {
    let preview: { ajos: { name: string; unpaidKobo: number; organizer: boolean }[] };
    try { preview = await api('/v1/users/me/deletion-preview'); }
    catch (error) { await confirm({ title: 'Could not check your Ajos', message: (error as Error).message, confirmLabel: 'OK' }); return; }
    const affected = preview.ajos.length ? ` You are in ${preview.ajos.length} Ajo${preview.ajos.length === 1 ? '' : 's'}. Active Ajos you organize will be cancelled. Your past contribution records will remain visible to members.` : '';
    const ok = await confirm({
      title: 'Delete your account?',
      message:
        "This removes your personal details and sign-ins. Records you share with other people stay so their balances still add up. This can't be undone." + affected,
      confirmLabel: 'Delete account',
      destructive: true,
    });
    if (!ok) return;
    try { await api('/v1/users/me', { method: 'DELETE', body: { confirm: true } }); await setTokens(null); router.replace('/'); }
    catch (error) { await confirm({ title: 'Could not delete account', message: (error as Error).message, confirmLabel: 'OK' }); }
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
        <Button variant="danger" block label="Delete account" onPress={deleteAccount} />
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
