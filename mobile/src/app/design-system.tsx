import { Stack } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
  Amount,
  Avatar,
  Button,
  Card,
  DateField,
  DueLabel,
  Icon,
  IconButton,
  ListRow,
  NavigationBar,
  Screen,
  SegmentedControl,
  Sheet,
  SkeletonGroup,
  SkeletonRow,
  SkyPanel,
  StatusPill,
  Text,
  TextField,
  Toggle,
  useConfirm,
  useSnackbar,
} from '@/components/ui';
import { BRAND } from '@/constants/brand';
import { formatDate, formatRelative, formatTime } from '@/lib/dates';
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

const destinations = [
  { key: 'expenses', label: 'Expenses', icon: 'expenses' },
  { key: 'groups', label: 'Groups', icon: 'groups', badge: 3 },
  { key: 'ajo', label: 'Ajo', icon: 'ajo' },
  { key: 'profile', label: 'Profile', icon: 'profile' },
] as const;

const splitTypes = [
  { value: 'equal', label: 'Equally', hint: 'Everyone pays the same' },
  { value: 'exact', label: 'Exact amounts', hint: 'Type what each person owes' },
  { value: 'percent', label: 'Percentages', hint: 'Split by percent' },
  { value: 'shares', label: 'Shares', hint: 'e.g. 2 shares for a couple' },
] as const;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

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
  const [tab, setTab] = useState<(typeof destinations)[number]['key']>('expenses');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [split, setSplit] = useState<(typeof splitTypes)[number]['value']>('equal');
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const [toggleOn, setToggleOn] = useState(true);
  const confirm = useConfirm();
  const snackbar = useSnackbar();
  const [now] = useState(() => new Date());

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
        <Text variant="body">Body. Split any bill in seconds and always know who owes you.</Text>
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
        <View style={styles.row}>
          <Toggle value={toggleOn} onValueChange={setToggleOn} label="Example toggle" />
          <Toggle value={false} onValueChange={() => {}} label="Example toggle, off" interactive={false} />
        </View>
      </Section>

      <Section title="Navigation bar">
        <NavigationBar
          items={destinations}
          active={tab}
          onSelect={setTab}
          action={{ label: 'Add expense', icon: 'add', onPress: () => snackbar.show({ message: 'Add expense' }) }}
          pinned={false}
        />
      </Section>

      <Section title="Bottom sheet">
        <Button label="Choose split type" variant="secondary" icon="people" onPress={() => setSheetOpen(true)} />
        <Text variant="bodySm" color="textMute">
          Selected: {splitTypes.find((t) => t.value === split)?.label}
        </Text>
        <Sheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          title="Split type"
          description="How should this bill be shared?"
          footer={<Button label="Done" block onPress={() => setSheetOpen(false)} />}
        >
          <Card padding="none" divided dividerInset="text">
            {splitTypes.map((type) => (
              <ListRow
                key={type.value}
                title={type.label}
                subtitle={type.hint}
                accessibilityState={{ selected: split === type.value }}
                trailing={split === type.value ? <Icon name="check" /> : undefined}
                onPress={() => setSplit(type.value)}
              />
            ))}
          </Card>
        </Sheet>
      </Section>

      <Section title="Dialogs and confirmations">
        <View style={styles.row}>
          <Button
            label="Delete bill"
            variant="danger"
            size="sm"
            icon="trash"
            onPress={async () => {
              const ok = await confirm({
                title: 'Delete this bill?',
                message: 'Everyone on it will stop seeing it. This cannot be undone.',
                confirmLabel: 'Delete bill',
                destructive: true,
              });
              if (ok) snackbar.show({ message: 'Bill deleted' });
            }}
          />
          <Button
            label="Mark as paid"
            variant="outline"
            size="sm"
            icon="check"
            onPress={async () => {
              const ok = await confirm({
                title: 'Mark Tobi as paid?',
                message: 'Use this when they paid you outside the app.',
                confirmLabel: 'Mark as paid',
              });
              if (ok) snackbar.show({ message: 'Marked as paid' });
            }}
          />
        </View>
      </Section>

      <Section title="Snackbars">
        <View style={styles.row}>
          <Button label="Bill added" variant="secondary" size="sm" onPress={() => snackbar.show({ message: 'Bill added' })} />
          <Button
            label="With Undo"
            variant="secondary"
            size="sm"
            onPress={() =>
              snackbar.show({
                message: 'Removed Chiamaka from the bill',
                action: { label: 'Undo', onPress: () => snackbar.show({ message: 'Chiamaka is back on the bill' }) },
              })
            }
          />
        </View>
      </Section>

      <Section title="Loading skeletons">
        <Card padding="none">
          <SkeletonGroup label="Loading bills">
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </SkeletonGroup>
        </Card>
      </Section>

      <Section title="Dates">
        <Card padding="none" divided dividerInset="text">
          <ListRow title={formatDate(now, now)} subtitle={`${formatTime(now)} · formatDate`} />
          <ListRow title={formatDate(new Date(now.getTime() - DAY), now)} subtitle="formatDate, a day ago" />
          <ListRow title={formatDate(new Date(now.getTime() - 3 * DAY), now)} subtitle="formatDate, this week" />
          <ListRow title={formatDate(new Date(now.getTime() - 20 * DAY), now)} subtitle="formatDate, this year" />
          <ListRow title={formatDate(new Date(now.getTime() - 400 * DAY), now)} subtitle="formatDate, another year" />
          <ListRow title={formatRelative(new Date(now.getTime() - 5 * 60 * 1000), now)} subtitle="formatRelative, activity" />
          <ListRow title={formatRelative(new Date(now.getTime() - 2 * HOUR - 60000), now)} subtitle="formatRelative, earlier today" />
        </Card>
        <View style={styles.dueList}>
          <DueLabel due={now} now={now} />
          <DueLabel due={new Date(now.getTime() + DAY)} now={now} />
          <DueLabel due={new Date(now.getTime() + 4 * DAY)} now={now} />
          <DueLabel due={new Date(now.getTime() + 12 * DAY)} now={now} />
          <DueLabel due={new Date(now.getTime() - 2 * DAY)} now={now} />
        </View>
        <DateField
          label="Due date"
          value={dueDate}
          onChange={setDueDate}
          minimumDate={now}
          hint={`Optional. ${BRAND.name} only nudges people after this date.`}
        />
      </Section>

      <Section title="Sky panel (onboarding only)">
        <SkyPanel style={styles.sky}>
          <Text variant="headline" color="textOnSky">
            Nobody owes you yet.
          </Text>
          <Text variant="bodySm" color="textOnSky">
            Add a bill and split it in seconds.
          </Text>
          <View style={styles.skyAction}>
            <Button label="Add a bill" arrow />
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
  dueList: { gap: t.space['2xs'] },
}));
