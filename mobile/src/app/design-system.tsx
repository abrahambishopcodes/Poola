import { Stack } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
  Amount,
  Avatar,
  Button,
  Card,
  IconButton,
  ListRow,
  Screen,
  SegmentedControl,
  SkyPanel,
  StatusPill,
  Text,
  TextField,
} from '@/components/ui';
import { makeStyles, useTheme, type ColorRoles } from '@/theme';

/**
 * Dev-only reference of every token and component, in the current scheme.
 * All names and amounts here are example data.
 */
const tones = [
  { value: 'friendly', label: 'Friendly' },
  { value: 'neutral', label: 'Neutral' },
  { value: 'firm', label: 'Firm' },
  { value: 'pidgin', label: 'Pidgin' },
] as const;

const swatches: (keyof ColorRoles)[] = [
  'background',
  'surface',
  'surfaceMuted',
  'surfaceRaised',
  'text',
  'textSoft',
  'textMute',
  'primary',
  'settled',
  'due',
  'error',
  'line',
  'lineStrong',
];

export default function DesignSystem() {
  const theme = useTheme();
  const styles = useStyles();
  const [tone, setTone] = useState<(typeof tones)[number]['value']>('friendly');
  const [paidKey, setPaidKey] = useState(0);
  const [amount, setAmount] = useState('');

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Design system' }} />

      <Section title="Colour">
        <View style={styles.swatches}>
          {swatches.map((role) => (
            <View key={role} style={styles.swatch}>
              <View style={[styles.chip, { backgroundColor: theme.colors[role] }]} />
              <Text variant="caption" color="textMute" numberOfLines={1}>
                {role}
              </Text>
            </View>
          ))}
        </View>
      </Section>

      <Section title="Type">
        <Amount kobo={4_850_000} size="hero" />
        <Text variant="display">Display</Text>
        <Text variant="headline">Headline</Text>
        <Text variant="title">Title</Text>
        <Amount kobo={1_250_050} size="lg" />
        <Text variant="titleSm">Title small: list names</Text>
        <Text variant="body">Body. Poola reminds them, nicely, so you never have to be the bad guy.</Text>
        <Text variant="bodySm" color="textSoft">
          Body small in ink soft, for supporting copy.
        </Text>
        <Text variant="label">Label: buttons</Text>
        <Text variant="labelSm">Label small: chips and fields</Text>
        <Text variant="caption" color="textMute">
          Caption: 2 hours ago
        </Text>
        <Text variant="mono" color="textSoft">
          poola.app/s/2K9F4
        </Text>
      </Section>

      <Section title="Buttons">
        <Button label="Send reminder" arrow block />
        <View style={styles.row}>
          <Button label="Split" variant="secondary" icon="people" />
          <Button label="Edit" variant="outline" icon="edit" />
          <Button label="Later" variant="ghost" />
        </View>
        <View style={styles.row}>
          <Button label="Add" size="sm" icon="add" />
          <Button label="Delete" size="sm" variant="danger" />
          <Button label="Saving" size="sm" loading />
          <Button label="Disabled" size="sm" disabled />
        </View>
        <View style={styles.row}>
          <IconButton icon="share" label="Share" />
          <IconButton icon="bell" label="Reminders" variant="tonal" />
          <IconButton icon="more" label="More" />
        </View>
      </Section>

      <Section title="Status">
        <View style={styles.row}>
          <StatusPill key={paidKey} status="paid" land={paidKey > 0} />
          <StatusPill status="owes" />
          <StatusPill status="part" />
          <StatusPill status="pending" />
        </View>
        <Button label="Replay PAID landing" size="sm" variant="secondary" onPress={() => setPaidKey((k) => k + 1)} />
      </Section>

      <Section title="Grouped list (example data)">
        <Card padding="none" divided>
          <ListRow
            title="Tobi Adeyemi"
            subtitle="Suya, Friday · due tomorrow"
            leading={<Avatar name="Tobi Adeyemi" />}
            trailing={
              <>
                <Amount kobo={250_000} />
                <StatusPill status="owes" />
              </>
            }
            chevron
            onPress={() => {}}
          />
          <ListRow
            title="Room 4B groceries"
            subtitle="3 people · 2 settled"
            leading={<Avatar name="Room Four" />}
            trailing={
              <>
                <Amount kobo={1_800_000} />
                <StatusPill status="part" />
              </>
            }
            chevron
            onPress={() => {}}
          />
          <ListRow
            title="Chiamaka Obi"
            subtitle="Data bundle · settled today"
            leading={<Avatar name="Chiamaka Obi" />}
            trailing={
              <>
                <Amount kobo={150_000} color="textMute" />
                <StatusPill status="paid" />
              </>
            }
            chevron
            onPress={() => {}}
          />
        </Card>
      </Section>

      <Section title="Controls">
        <SegmentedControl label="Reminder tone" options={tones} value={tone} onChange={setTone} />
        <TextField
          label="Amount"
          prefix="₦"
          keyboardType="number-pad"
          placeholder="0"
          value={amount}
          onChangeText={setAmount}
          hint="Everyone sees the same total."
        />
        <TextField label="What was it for?" placeholder="Suya, data, rent…" />
        <TextField label="Phone number" placeholder="0803 000 0000" error="Enter an 11-digit number, like 0803 000 0000." />
      </Section>

      <Section title="Sky panel (onboarding and empty states only)">
        <SkyPanel style={styles.sky}>
          <Text variant="headline" color="textOnSky">
            Nobody owes you yet.
          </Text>
          <Text variant="bodySm" color="textOnSky">
            Add an entry and Poola does the reminding.
          </Text>
          <View style={styles.skyAction}>
            <Button label="Add an entry" arrow />
          </View>
        </SkyPanel>
      </Section>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  section: { gap: t.space.sm, paddingTop: t.space.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.xs, alignItems: 'center' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
  swatch: { width: 72, gap: t.space['2xs'] },
  chip: {
    height: 48,
    borderRadius: t.radius.sm,
    borderWidth: 1,
    borderColor: t.colors.line,
  },
  sky: { minHeight: 240, justifyContent: 'flex-end', gap: t.space.xs },
  skyAction: { alignItems: 'flex-start', marginTop: t.space.xs },
}));
