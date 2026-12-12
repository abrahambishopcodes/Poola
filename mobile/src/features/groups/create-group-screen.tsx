import { Contact } from 'expo-contacts';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  Amount,
  Avatar,
  Button,
  Card,
  DateField,
  Icon,
  IconButton,
  ListRow,
  Screen,
  SegmentedControl,
  Text,
  TextField,
  useSnackbar,
} from '@/components/ui';
import { upsertPersonInStore, useExpensesStore } from '@/features/expenses/expenses-store';
import { makeStyles } from '@/theme';

import {
  addGroup,
  computePerPersonContributionKobo,
  createMemberDraftFromInput,
  type ContributionMode,
  type GroupMember,
  type GroupType,
} from './groups-store';

const GROUP_TYPES: readonly { value: GroupType; label: string }[] = [
  { value: 'contributions', label: 'Savings pool' },
  { value: 'expenses', label: 'Expense group' },
] as const;

const CONTRIBUTION_MODES: readonly { value: ContributionMode; label: string }[] = [
  { value: 'fixed_target', label: 'Fixed target' },
  { value: 'fixed_amount', label: 'Fixed amount each' },
] as const;

const MAX_AMOUNT_KOBO = 100_000_000 * 100;

type DraftMember = Omit<GroupMember, 'joinedAt'>;

export function CreateGroupScreen() {
  const styles = useStyles();
  const snackbar = useSnackbar();
  const params = useLocalSearchParams<{ type?: GroupType }>();
  const { people: existingContacts } = useExpensesStore();

  const [type, setType] = useState<GroupType>(
    params.type === 'expenses' ? 'expenses' : 'contributions',
  );
  const [contributionMode, setContributionMode] = useState<ContributionMode>('fixed_target');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [ownerContributes, setOwnerContributes] = useState(true);
  const [lockOnCreate, setLockOnCreate] = useState(true);
  const [simplifyPayments, setSimplifyPayments] = useState(true);
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const [members, setMembers] = useState<DraftMember[]>([{ id: 'you', name: 'You' }]);
  const [newMemberInput, setNewMemberInput] = useState('');
  const [error, setError] = useState('');

  const enteredKobo = Math.round((Number(amountInput.replace(/,/g, '')) || 0) * 100);

  const contributorCount = useMemo(
    () => members.filter((m) => m.id !== 'you' || ownerContributes).length,
    [members, ownerContributes],
  );

  const perPersonKobo = useMemo(
    () =>
      computePerPersonContributionKobo({
        contributionMode,
        targetKobo: contributionMode === 'fixed_target' ? enteredKobo : 0,
        fixedAmountKobo: contributionMode === 'fixed_amount' ? enteredKobo : 0,
        contributorCount,
      }),
    [contributionMode, contributorCount, enteredKobo],
  );

  const expectedPoolKobo = perPersonKobo * contributorCount;

  const suggestedContacts = useMemo(
    () =>
      existingContacts.filter(
        (c) =>
          c.id !== 'you' &&
          !members.some(
            (m) => m.id === c.id || m.name.trim().toLowerCase() === c.name.trim().toLowerCase(),
          ),
      ),
    [existingContacts, members],
  );

  const addDraftMember = (draft: DraftMember) => {
    const maxMembers = type === 'contributions' ? 200 : 50;
    if (members.length >= maxMembers) {
      setError(`Maximum of ${maxMembers} members reached.`);
      return;
    }
    const duplicate = members.some(
      (m) =>
        m.id === draft.id ||
        (!!draft.email && m.email?.toLowerCase() === draft.email.toLowerCase()) ||
        (!!draft.phone && m.phone === draft.phone) ||
        m.name.trim().toLowerCase() === draft.name.trim().toLowerCase(),
    );
    if (duplicate) {
      setError(`${draft.name} is already added.`);
      return;
    }
    setMembers((all) => [...all, draft]);
    setError('');
  };

  const handleAddTypedMember = () => {
    const raw = newMemberInput.trim();
    if (!raw) {
      setError('Enter a name, phone number, or email.');
      return;
    }
    if (raw.length > 60) {
      setError('Member name must be 60 characters or fewer.');
      return;
    }
    addDraftMember(createMemberDraftFromInput(raw));
    setNewMemberInput('');
  };

  const handlePickContact = async () => {
    try {
      const contact = await Contact.presentPicker();
      if (!contact) return;
      const [fullName, emails, phones] = await Promise.all([
        contact.getFullName(),
        contact.getEmails(),
        contact.getPhones(),
      ]);
      const email = emails[0]?.address;
      const phone = phones[0]?.number;
      addDraftMember({
        id: `contact:${contact.id}`,
        name: fullName || email || phone || 'Contact',
        email,
        phone,
      });
    } catch {
      snackbar.show({ message: 'Could not open phone contacts' });
    }
  };

  const submit = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Enter a group name.');
      return;
    }
    if (trimmedName.length > 60) {
      setError('Group name must be 60 characters or fewer.');
      return;
    }
    if (description.trim().length > 500) {
      setError('Description must be 500 characters or fewer.');
      return;
    }
    if (members.length < 2) {
      setError('Add at least one other member.');
      return;
    }

    if (type === 'contributions') {
      if (enteredKobo < 100) {
        setError(
          contributionMode === 'fixed_target'
            ? 'Enter a target amount of at least ₦1.'
            : 'Enter an amount per person of at least ₦1.',
        );
        return;
      }
      if (enteredKobo > MAX_AMOUNT_KOBO) {
        setError('Amount cannot exceed ₦100,000,000.');
        return;
      }
      if (contributorCount < 2 && lockOnCreate && contributionMode === 'fixed_target') {
        setError('At least 2 contributors are required to lock a fixed-target pool.');
        return;
      }
    }

    for (const m of members) {
      if (m.id !== 'you') {
        upsertPersonInStore({ id: m.id, name: m.name, email: m.email, phone: m.phone });
      }
    }

    const group = addGroup({
      name: trimmedName,
      description: description.trim(),
      type,
      contributionMode,
      targetKobo:
        type === 'contributions'
          ? contributionMode === 'fixed_target'
            ? enteredKobo
            : expectedPoolKobo
          : enteredKobo,
      fixedAmountKobo:
        type === 'contributions' && contributionMode === 'fixed_amount' ? enteredKobo : 0,
      ownerContributes,
      locked:
        type === 'contributions' && contributionMode === 'fixed_target' ? lockOnCreate : true,
      simplifyPayments,
      dueDate: dueDate?.toISOString(),
      members,
    });

    setError('');
    snackbar.show({
      message: type === 'contributions' ? 'Savings pool created' : 'Expense group created',
    });
    router.replace({ pathname: '/group/[id]', params: { id: group.id } });
  };

  return (
    <Screen
      footer={
        <Button
          label={type === 'contributions' ? 'Create savings pool' : 'Create expense group'}
          block
          arrow
          onPress={submit}
        />
      }
    >
      <Stack.Screen options={{ title: 'Create group' }} />

      <View style={styles.form}>
        <SegmentedControl
          label="Group type"
          options={GROUP_TYPES}
          value={type}
          onChange={(next) => {
            setType(next);
            setError('');
          }}
        />

        <TextField
          label="Group name"
          placeholder={
            type === 'contributions'
              ? 'e.g. Acme Field Trip'
              : 'e.g. Room 4B'
          }
          value={name}
          onChangeText={(v) => {
            setName(v);
            if (error) setError('');
          }}
          returnKeyType="next"
        />

        <TextField
          label="Description (optional)"
          placeholder="What is this group for?"
          value={description}
          onChangeText={setDescription}
        />

        {type === 'contributions' ? (
          <View style={styles.section}>
            <SegmentedControl
              label="Contribution mode"
              options={CONTRIBUTION_MODES}
              value={contributionMode}
              onChange={(next) => {
                setContributionMode(next);
                setError('');
              }}
            />

            <TextField
              label={
                contributionMode === 'fixed_target'
                  ? 'Target amount'
                  : 'Amount per person'
              }
              placeholder="0"
              prefix="₦"
              keyboardType="decimal-pad"
              value={amountInput}
              onChangeText={(v) => {
                setAmountInput(v.replace(/[^\d.]/g, ''));
                if (error) setError('');
              }}
            />

            {enteredKobo > 0 && contributorCount > 0 ? (
              <Card padding="md">
                <View style={styles.previewRow}>
                  <View style={styles.previewCol}>
                    <Text variant="caption" color="textMute">
                      Each pays
                    </Text>
                    <Amount kobo={perPersonKobo} size="lg" />
                  </View>
                  <View style={styles.previewColRight}>
                    <Text variant="caption" color="textMute">
                      Pool total ({contributorCount})
                    </Text>
                    <Amount kobo={expectedPoolKobo} size="lg" />
                  </View>
                </View>
              </Card>
            ) : null}

            <Card padding="none" divided dividerInset="text">
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: ownerContributes }}
                onPress={() => setOwnerContributes((v) => !v)}
                style={styles.optionRow}
              >
                <Text variant="body">I am contributing too</Text>
                <View style={[styles.checkbox, ownerContributes && styles.checked]}>
                  {ownerContributes ? <Icon name="check" size={14} color="textOnPrimary" /> : null}
                </View>
              </Pressable>

              {contributionMode === 'fixed_target' ? (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: lockOnCreate }}
                  onPress={() => setLockOnCreate((v) => !v)}
                  style={styles.optionRow}
                >
                  <Text variant="body">Lock member list & open payments</Text>
                  <View style={[styles.checkbox, lockOnCreate && styles.checked]}>
                    {lockOnCreate ? <Icon name="check" size={14} color="textOnPrimary" /> : null}
                  </View>
                </Pressable>
              ) : null}
            </Card>
          </View>
        ) : (
          <Card padding="none">
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: simplifyPayments }}
              onPress={() => setSimplifyPayments((v) => !v)}
              style={styles.optionRow}
            >
              <Text variant="body">Simplify payments</Text>
              <View style={[styles.checkbox, simplifyPayments && styles.checked]}>
                {simplifyPayments ? <Icon name="check" size={14} color="textOnPrimary" /> : null}
              </View>
            </Pressable>
          </Card>
        )}

        <View style={styles.dateRow}>
          <View style={styles.dateFieldWrap}>
            <DateField
              label={
                type === 'contributions'
                  ? 'Target date (optional)'
                  : 'Settle-up date (optional)'
              }
              value={dueDate}
              onChange={setDueDate}
              minimumDate={new Date()}
            />
          </View>
          {dueDate ? (
            <Button
              label="Clear"
              variant="ghost"
              size="sm"
              onPress={() => setDueDate(null)}
            />
          ) : null}
        </View>

        <View style={styles.section}>
          <Text variant="label" color="text">
            Members · {members.length}
          </Text>

          <Card padding="none" divided>
            {members.map((member) => {
              const isYou = member.id === 'you';
              return (
                <ListRow
                  key={member.id}
                  title={isYou ? 'You' : member.name}
                  subtitle={
                    isYou
                      ? 'Owner'
                      : (member.phone ?? member.email ?? undefined)
                  }
                  leading={<Avatar name={member.name} size="sm" />}
                  trailing={
                    !isYou ? (
                      <IconButton
                        icon="close"
                        label={`Remove ${member.name}`}
                        onPress={() =>
                          setMembers((all) => all.filter((m) => m.id !== member.id))
                        }
                      />
                    ) : undefined
                  }
                />
              );
            })}
          </Card>

          {suggestedContacts.length > 0 ? (
            <View style={styles.chipWrap}>
              {suggestedContacts.map((c) => (
                <Pressable
                  key={c.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${c.name}`}
                  onPress={() =>
                    addDraftMember({
                      id: c.id,
                      name: c.name,
                      email: c.email,
                      phone: c.phone,
                    })
                  }
                  style={styles.chip}
                >
                  <Icon name="add" size={14} color="textSoft" />
                  <Text variant="labelSm" color="textSoft">
                    {c.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          <View style={styles.addRow}>
            <View style={styles.addInput}>
              <TextField
                label="Add member"
                placeholder="Name, phone, or email"
                value={newMemberInput}
                onChangeText={setNewMemberInput}
                onSubmitEditing={handleAddTypedMember}
                autoCapitalize="words"
                returnKeyType="done"
              />
            </View>
            <Button
              label="Add"
              variant="secondary"
              size="sm"
              icon="add"
              onPress={handleAddTypedMember}
              disabled={!newMemberInput.trim()}
            />
          </View>

          <Button
            label="Pick from phone contacts"
            variant="secondary"
            size="sm"
            icon="people"
            onPress={handlePickContact}
          />
        </View>

        {error ? (
          <Text variant="bodySm" color="error" accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  form: { gap: t.space.xl },
  section: { gap: t.space.sm },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: t.space.md,
  },
  previewCol: { flex: 1, gap: t.space['3xs'] },
  previewColRight: { flex: 1, alignItems: 'flex-end', gap: t.space['3xs'] },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: t.space.md,
    paddingVertical: t.space.sm,
    gap: t.space.md,
    minHeight: t.size.touch,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 1.5,
    borderColor: t.colors.lineStrong,
    borderRadius: t.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: t.space.xs,
  },
  dateFieldWrap: { flex: 1 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.xs },
  chip: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space['2xs'],
    paddingHorizontal: t.space.md,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: t.colors.line,
  },
  addRow: { flexDirection: 'row', alignItems: 'flex-end', gap: t.space.sm },
  addInput: { flex: 1 },
}));
