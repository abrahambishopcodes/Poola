import { Contact, requestPermissionsAsync } from 'expo-contacts';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Share, View } from 'react-native';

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
  const [lockOnCreate, setLockOnCreate] = useState(false);
  const [simplifyPayments, setSimplifyPayments] = useState(true);
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const [members, setMembers] = useState<DraftMember[]>([{ id: 'you', name: 'You' }]);
  const [intendedMemberCountInput, setIntendedMemberCountInput] = useState('2');
  const [newMemberInput, setNewMemberInput] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactAddress, setContactAddress] = useState('');
  const [contactId, setContactId] = useState('');
  const [showContactForm, setShowContactForm] = useState(false);
  const [error, setError] = useState('');

  const enteredKobo = Math.round((Number(amountInput.replace(/,/g, '')) || 0) * 100);

  const intendedMemberCount = Number.parseInt(intendedMemberCountInput, 10);
  const contributorCount = useMemo(() => {
    const intendedContributors = intendedMemberCount - (ownerContributes ? 0 : 1);
    const currentContributors = members.filter((m) => m.id !== 'you' || ownerContributes).length;
    return Math.max(currentContributors, Number.isFinite(intendedContributors) ? intendedContributors : 0);
  }, [intendedMemberCount, members, ownerContributes]);
  const addedContributorCount = members.filter((m) => m.id !== 'you' || ownerContributes).length;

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
          (!!c.email || !!c.phone) &&
          !members.some(
            (m) => m.id === c.id || m.name.trim().toLowerCase() === c.name.trim().toLowerCase(),
          ),
      ),
    [existingContacts, members],
  );

  const addDraftMember = (draft: DraftMember) => {
    const typeLimit = type === 'contributions' ? 200 : 50;
    const maxMembers = type === 'contributions' && Number.isInteger(intendedMemberCount)
      ? Math.min(typeLimit, intendedMemberCount)
      : typeLimit;
    if (members.length >= maxMembers) {
      setError(`Maximum of ${maxMembers} members reached.`);
      return false;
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
      return false;
    }
    setMembers((all) => [...all, draft]);
    setError('');
    return true;
  };

  const handleAddTypedMember = () => {
    const raw = newMemberInput.trim();
    if (!raw) {
      setError('Enter the member’s name first.');
      return;
    }
    if (raw.length > 60) {
      setError('Member name must be 60 characters or fewer.');
      return;
    }
    setContactName(raw);
    setContactAddress('');
    setContactId('');
    setShowContactForm(true);
    setNewMemberInput('');
    setError('');
  };

  const handleAddPhoneContact = () => {
    const address = contactAddress.trim();
    const parsed = createMemberDraftFromInput(address);
    if (!parsed.email && !parsed.phone) {
      setError('Enter a valid phone number or email address.');
      return;
    }
    const displayName = contactName.trim() || parsed.name;
    if (displayName.length > 60) {
      setError('Member name must be 60 characters or fewer.');
      return;
    }
    if (addDraftMember({ ...parsed, id: contactId || parsed.id, name: displayName })) {
      setContactName('');
      setContactAddress('');
      setContactId('');
      setShowContactForm(false);
    }
  };

  const handlePickContact = async () => {
    try {
      // Reading a chosen contact's phone and email needs this permission on Android.
      const { status } = await requestPermissionsAsync();
      if (status !== 'granted') {
        snackbar.show({ message: 'Allow contacts access to pick people' });
        return;
      }
      const contact = await Contact.presentPicker();
      if (!contact) return;
      const [fullName, emails, phones] = await Promise.all([
        contact.getFullName(),
        contact.getEmails(),
        contact.getPhones(),
      ]);
      const email = emails[0]?.address;
      const phone = phones[0]?.number;
      const address = email || phone;
      setContactName(fullName ?? '');
      setContactAddress(address ?? '');
      setContactId(`contact:${contact.id}`);
      setShowContactForm(true);
      if (!address) {
        setError('This contact has no phone number or email address. Add one to invite them.');
        return;
      }
      setError('');
    } catch {
      snackbar.show({ message: 'Could not open phone contacts' });
    }
  };

  const submit = async (shareInvite = false) => {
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
    const maxMembers = type === 'contributions' ? 200 : 50;
    if (type === 'contributions') {
      if (!Number.isInteger(intendedMemberCount) || intendedMemberCount < 1 || intendedMemberCount > maxMembers) {
        setError(`Enter an intended member count from 1 to ${maxMembers}.`);
        return;
      }
      if (!ownerContributes && intendedMemberCount < 2) {
        setError('Add at least one intended contributor when you are not contributing.');
        return;
      }
      if (members.length > intendedMemberCount) {
        setError('Intended member count cannot be lower than the members already added.');
        return;
      }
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
        type === 'contributions' && contributionMode === 'fixed_target'
          ? lockOnCreate && addedContributorCount >= 2
          : true,
      lockedPartKobo:
        type === 'contributions' && contributionMode === 'fixed_target' && lockOnCreate
          ? perPersonKobo
          : undefined,
      simplifyPayments,
      dueDate: dueDate?.toISOString(),
      intendedMemberCount: type === 'contributions' ? intendedMemberCount : undefined,
      members,
    });

    setError('');
    snackbar.show({
      message: type === 'contributions' ? 'Savings pool created' : 'Expense group created',
    });
    if (shareInvite) {
      const groupLabel = type === 'contributions' ? 'savings pool' : 'expense group';
      try {
        await Share.share({
          message: `Join "${group.name}" ${groupLabel} on Poola: mobile:///g/${group.inviteCode}`,
        });
      } catch {
        snackbar.show({ message: `Invite link: mobile:///g/${group.inviteCode}` });
      }
    }
    router.replace({ pathname: '/group/[id]', params: { id: group.id } });
  };

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <Button
            label={type === 'contributions' ? 'Create savings pool' : 'Create expense group'}
            block
            arrow
            onPress={() => submit()}
          />
          <Button
            label="Create & share invite link"
            variant="secondary"
            block
            icon="share"
            onPress={() => submit(true)}
          />
        </View>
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
                  disabled={addedContributorCount < 2}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: lockOnCreate, disabled: addedContributorCount < 2 }}
                  onPress={() => setLockOnCreate((v) => !v)}
                  style={[styles.optionRow, addedContributorCount < 2 && styles.disabledOption]}
                >
                  <Text variant="body">
                    {addedContributorCount < 2
                      ? 'Add another contributor before locking the list'
                      : 'Lock member list & open payments'}
                  </Text>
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
            Members · {members.length}{type === 'contributions' ? ` of ${intendedMemberCountInput || '—'}` : ''}
          </Text>

          {type === 'contributions' ? (
            <TextField
              label="Intended number of members (including you)"
              placeholder="2"
              keyboardType="number-pad"
              value={intendedMemberCountInput}
              onChangeText={(value) => {
                setIntendedMemberCountInput(value.replace(/\D/g, ''));
                setError('');
              }}
              returnKeyType="done"
            />
          ) : null}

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
                placeholder="Member name"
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

          {showContactForm ? (
            <Card padding="md">
              <View style={styles.contactReview}>
                <Text variant="label">Add contact details</Text>
                <TextField
                  label="Name"
                  placeholder="Member name"
                  value={contactName}
                  onChangeText={setContactName}
                  autoCapitalize="words"
                  returnKeyType="next"
                />
                <TextField
                  label="Phone or email"
                  placeholder="Phone number or email address"
                  value={contactAddress}
                  onChangeText={setContactAddress}
                  autoCapitalize="none"
                  returnKeyType="done"
                />
                <Button label="Add contact" variant="secondary" onPress={handleAddPhoneContact} />
              </View>
            </Card>
          ) : null}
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
  footer: { gap: t.space.xs },
  contactReview: { gap: t.space.sm },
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
  disabledOption: { opacity: 0.55 },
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
