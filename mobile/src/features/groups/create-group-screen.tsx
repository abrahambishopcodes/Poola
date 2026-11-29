import { Contact } from 'expo-contacts';
import * as ContactsLegacy from 'expo-contacts/legacy';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Card, Screen, SegmentedControl, Text, TextField, useSnackbar } from '@/components/ui';
import { upsertPersonInStore, type Person } from '@/features/expenses/expenses-store';
import { makeStyles } from '@/theme';

import {
  createGroup,
  GROUP_NAME_MAX,
  validateGroupInput,
  type GroupFormErrors,
  type GroupSplit,
} from './groups-store';

type Who = 'everyone' | 'owner';
type Toggle = 'on' | 'off';

const EMOJIS = ['👥', '🏠', '✈️', '🍲', '🎓', '⛪', '🎉', '💼'];

const splitOptions: { value: GroupSplit; label: string }[] = [
  { value: 'equal', label: 'Equal' },
  { value: 'shares', label: 'Shares' },
];

const whoOptions: { value: Who; label: string }[] = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'owner', label: 'Only me' },
];

const simplifyOptions: { value: Toggle; label: string }[] = [
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
];

export function CreateGroupScreen() {
  const styles = useStyles();
  const snackbar = useSnackbar();

  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [splitType, setSplitType] = useState<GroupSplit>('equal');
  const [who, setWho] = useState<Who>('everyone');
  const [simplify, setSimplify] = useState<Toggle>('on');
  const [invitees, setInvitees] = useState<Person[]>([]);
  const [personInput, setPersonInput] = useState('');
  const [errors, setErrors] = useState<GroupFormErrors>({});
  const [inputError, setInputError] = useState('');

  const addInvitee = (person: Person) => {
    const duplicate = invitees.some(
      (p) =>
        p.id === person.id ||
        (!!person.email && p.email?.toLowerCase() === person.email.toLowerCase()) ||
        (!!person.phone && p.phone === person.phone) ||
        p.name.trim().toLowerCase() === person.name.trim().toLowerCase(),
    );
    if (duplicate) {
      setInputError('This person is already in the group.');
      return;
    }
    setInvitees((all) => [...all, person]);
    setErrors((e) => ({ ...e, people: undefined }));
    setInputError('');
  };

  const addByInput = () => {
    const raw = personInput.trim();
    if (!raw) {
      setInputError('Enter a name, email, or phone number.');
      return;
    }
    const isEmail = /^\S+@\S+\.\S+$/.test(raw);
    const isPhone = /^[+\d][\d\s-]{6,}$/.test(raw);
    if (isEmail) {
      const email = raw.toLowerCase();
      addInvitee({ id: `email:${email}`, name: email.split('@')[0], email });
    } else if (isPhone) {
      addInvitee({ id: `phone:${raw.replace(/\s+/g, '')}`, name: raw, phone: raw });
    } else {
      const slug = raw.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      addInvitee({ id: `person:${slug}-${Date.now().toString(36)}`, name: raw });
    }
    setPersonInput('');
  };

  const addContact = async () => {
    try {
      // Reading a chosen contact's phone and email needs this permission on Android.
      const permission = await ContactsLegacy.requestPermissionsAsync();
      if (!permission.granted) {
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
      addInvitee({
        id: `contact:${contact.id}`,
        name: fullName || email || phone || 'Contact',
        email,
        phone,
      });
    } catch {
      snackbar.show({ message: 'Could not open contacts' });
    }
  };

  const removeInvitee = (id: string) => {
    setInvitees((all) => all.filter((p) => p.id !== id));
  };

  const submit = () => {
    const input = {
      name,
      emoji,
      splitType,
      ownerOnly: who === 'owner',
      simplify: simplify === 'on',
      invitees,
    };
    const found = validateGroupInput(input);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    for (const person of invitees) upsertPersonInStore(person);
    const group = createGroup(input);
    snackbar.show({ message: `${group.name} created` });
    if (router.canGoBack()) router.back();
    else router.replace('/groups');
  };

  const peopleCount = invitees.length + 1;

  return (
    <Screen footer={<Button label="Create group" onPress={submit} block arrow />}>
      <View style={styles.form}>
        <TextField
          label="Group name"
          placeholder="Room 4B, Field Trip, Class dues"
          value={name}
          maxLength={GROUP_NAME_MAX}
          onChangeText={(v) => {
            setName(v);
            if (errors.name) setErrors((e) => ({ ...e, name: undefined }));
          }}
          error={errors.name}
        />

        <View style={styles.block}>
          <Text variant="labelSm" color="textSoft">
            Icon
          </Text>
          <View style={styles.chips}>
            {EMOJIS.map((item) => (
              <Pressable
                key={item}
                accessibilityRole="radio"
                accessibilityLabel={`Group icon ${item}`}
                accessibilityState={{ selected: emoji === item }}
                onPress={() => setEmoji(item)}
                style={[styles.chip, emoji === item && styles.chipSelected]}
              >
                <Text variant="title">{item}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.block}>
          <Text variant="labelSm" color="textSoft">
            Usual split
          </Text>
          <SegmentedControl options={splitOptions} value={splitType} onChange={setSplitType} label="Usual split" />
        </View>

        <View style={styles.block}>
          <Text variant="labelSm" color="textSoft">
            Who can add expenses
          </Text>
          <SegmentedControl options={whoOptions} value={who} onChange={setWho} label="Who can add expenses" />
        </View>

        <View style={styles.block}>
          <Text variant="labelSm" color="textSoft">
            Simplify payments
          </Text>
          <SegmentedControl
            options={simplifyOptions}
            value={simplify}
            onChange={setSimplify}
            label="Simplify payments"
          />
        </View>

        <View style={styles.block}>
          <Text variant="labelSm" color="textSoft">
            People
          </Text>
          <TextField
            label="Name, phone, or email"
            placeholder="e.g. Faith Andrew or faith@email.com"
            value={personInput}
            onChangeText={(v) => {
              setPersonInput(v);
              if (inputError) setInputError('');
            }}
            onSubmitEditing={addByInput}
            autoCapitalize="words"
            autoCorrect={false}
            error={inputError || undefined}
          />
          <View style={styles.addRow}>
            <Button
              label="Add"
              variant="secondary"
              size="sm"
              icon="add"
              onPress={addByInput}
              disabled={!personInput.trim()}
            />
            <Button
              label="Pick from contacts"
              variant="secondary"
              size="sm"
              icon="people"
              onPress={addContact}
            />
          </View>

          <Card padding="none">
            <View style={styles.personRow}>
              <Text variant="body">You (owner)</Text>
            </View>
            {invitees.map((person) => (
              <View key={person.id} style={[styles.personRow, styles.divided]}>
                <Text variant="body">{person.name}</Text>
                <Button label="Remove" variant="ghost" size="sm" onPress={() => removeInvitee(person.id)} />
              </View>
            ))}
          </Card>
          <Text variant="caption" color={errors.people ? 'error' : 'textMute'}>
            {errors.people ?? `${peopleCount} ${peopleCount === 1 ? 'person' : 'people'} including you`}
          </Text>
        </View>
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  form: { gap: t.space.lg },
  block: { gap: t.space.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.xs },
  chip: {
    minWidth: t.size.buttonMd,
    minHeight: t.size.buttonMd,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  chipSelected: { borderColor: t.colors.text },
  addRow: { flexDirection: 'row', gap: t.space.xs },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: t.space.md,
    paddingVertical: t.space.xs,
  },
  divided: { borderTopWidth: 1, borderTopColor: t.colors.line },
}));