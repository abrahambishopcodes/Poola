import { Contact } from 'expo-contacts';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Share, View } from 'react-native';

import {
  Amount,
  Avatar,
  Button,
  Card,
  DueLabel,
  Icon,
  ListRow,
  Screen,
  SegmentedControl,
  Sheet,
  StatusPill,
  Text,
  TextField,
  useConfirm,
  useSnackbar,
} from '@/components/ui';
import {
  computePairwiseDeltaKobo,
  deleteExpenseFromStore,
  type ExpenseRecord,
  upsertPersonInStore,
  useExpensesStore,
} from '@/features/expenses/expenses-store';
import { formatDate, formatRelative } from '@/lib/dates';
import { formatNaira } from '@/lib/naira';
import { makeStyles, useTheme } from '@/theme';

import {
  addGroupMember,
  addGroupMemberManually,
  computeContributionSummary,
  computeExpenseGroupSummary,
  confirmContributionPayment,
  createMemberDraftFromInput,
  deleteGroupFromStore,
  formatReminderPreview,
  type GroupRecord,
  type MemberContributionStatus,
  type PaymentMethod,
  recordContributionPayment,
  recordGroupSettlement,
  type ReminderTone,
  removeGroupMember,
  shareContributionShortfall,
  toggleContributionGroupLock,
  toggleExpenseGroupSimplify,
  toggleGroupClosed,
  undoOrRejectContributionPayment,
  useGroupsStore,
} from './groups-store';

type PoolTab = 'members' | 'activity' | 'rules';
type ExpenseGroupTab = 'expenses' | 'balances' | 'settle';
type MemberFilter = 'all' | 'unpaid' | 'paid' | 'pending';

const POOL_TABS: readonly { value: PoolTab; label: string }[] = [
  { value: 'members', label: 'Members' },
  { value: 'activity', label: 'Payments' },
  { value: 'rules', label: 'Details' },
] as const;

const EXPENSE_GROUP_TABS: readonly { value: ExpenseGroupTab; label: string }[] = [
  { value: 'expenses', label: 'Expenses' },
  { value: 'balances', label: 'Balances' },
  { value: 'settle', label: 'Settle up' },
] as const;

const PAYMENT_METHODS: readonly { value: PaymentMethod; label: string }[] = [
  { value: 'transfer', label: 'Transfer' },
  { value: 'cash', label: 'Cash' },
  { value: 'other', label: 'Other' },
] as const;

const REMINDER_TONES: readonly { value: ReminderTone; label: string }[] = [
  { value: 'friendly', label: 'Friendly' },
  { value: 'neutral', label: 'Neutral' },
  { value: 'firm', label: 'Firm' },
  { value: 'pidgin', label: 'Pidgin' },
] as const;

export function GroupDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const groups = useGroupsStore();
  const group = groups.find((g) => g.id === id);

  if (!group) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Group' }} />
        <Card padding="lg">
          <Text variant="title">Group not found</Text>
          <Text variant="bodySm" color="textSoft">
            This group may have been deleted.
          </Text>
          <Button
            label="Back to groups"
            variant="secondary"
            onPress={() => router.replace('/(tabs)/groups')}
          />
        </Card>
      </Screen>
    );
  }

  return group.type === 'contributions' ? (
    <ContributionGroupView group={group} />
  ) : (
    <ExpenseGroupView group={group} />
  );
}

function ContributionGroupView({ group }: { group: GroupRecord }) {
  const styles = useStyles();
  const theme = useTheme();
  const snackbar = useSnackbar();
  const confirm = useConfirm();
  const { people: existingContacts } = useExpensesStore();

  const summary = useMemo(() => computeContributionSummary(group), [group]);

  const [tab, setTab] = useState<PoolTab>('members');
  const [memberFilter, setMemberFilter] = useState<MemberFilter>('all');
  const [newMemberInput, setNewMemberInput] = useState('');
  const [manualMemberName, setManualMemberName] = useState('');
  const [manualMemberContact, setManualMemberContact] = useState('');
  const [manualMemberId, setManualMemberId] = useState('');
  const [showManualContactForm, setShowManualContactForm] = useState(false);
  const [memberAddError, setMemberAddError] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [paymentAmountInput, setPaymentAmountInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('transfer');
  const [paymentError, setPaymentError] = useState('');
  const [landedMemberId, setLandedMemberId] = useState<string | null>(null);
  const [landKey, setLandKey] = useState(0);

  const [reminderTarget, setReminderTarget] = useState<{
    memberName: string;
    amountKobo: number;
    isBulk: boolean;
    contactDetails?: string[];
  } | null>(null);
  const [reminderTone, setReminderTone] = useState<ReminderTone>('friendly');

  const selectedStatus =
    summary.memberStatuses.find((m) => m.member.id === selectedMemberId) ?? null;

  const canAddMembers =
    !group.closed &&
    (group.contributionMode === 'fixed_amount' ||
      !group.locked ||
      summary.targetShortfallKobo > 0);

  const suggestedContacts = useMemo(
    () =>
      existingContacts.filter(
        (c) =>
          c.id !== 'you' &&
          (!!c.email || !!c.phone) &&
          !group.members.some(
            (m) => m.id === c.id || m.name.trim().toLowerCase() === c.name.trim().toLowerCase(),
          ),
      ),
    [existingContacts, group.members],
  );

  const filteredMembers = useMemo(
    () =>
      summary.memberStatuses.filter((item) => {
        if (memberFilter === 'paid') return item.pillStatus === 'paid';
        if (memberFilter === 'pending') return item.pendingKobo > 0;
        if (memberFilter === 'unpaid') return item.remainingKobo > 0;
        return true;
      }),
    [memberFilter, summary.memberStatuses],
  );

  const openMemberSheet = (item: MemberContributionStatus) => {
    const PayableLeft = Math.max(0, item.remainingKobo - item.pendingKobo);
    setSelectedMemberId(item.member.id);
    setPaymentAmountInput(PayableLeft > 0 ? String(PayableLeft / 100) : '');
    setPaymentMethod('transfer');
    setPaymentError('');
  };

  const handleInvite = async () => {
    const shareText = `Join "${group.name}" on Poola (${formatNaira(summary.perPersonKobo)} per person): mobile:///g/${group.inviteCode}`;
    try {
      await Share.share({ message: shareText });
    } catch {
      snackbar.show({ message: `Invite link: mobile:///g/${group.inviteCode}` });
    }
  };

  const handleToggleLock = () => {
    const res = toggleContributionGroupLock(group.id);
    if (!res.ok) {
      snackbar.show({ message: res.error ?? 'Could not update lock state' });
      return;
    }
    snackbar.show({
      message: group.locked
        ? 'Member list unlocked'
        : `Member list locked at ${formatNaira(summary.perPersonKobo)} each`,
    });
  };

  const handleAddMember = (rawInput?: {
    id: string;
    name: string;
    email?: string;
    phone?: string;
  }) => {
    if (rawInput) {
      if (!rawInput.email && !rawInput.phone) {
        snackbar.show({ message: 'Add a phone number or email before adding this member.' });
        return;
      }
      const res = addGroupMemberManually(group.id, rawInput);
      if (!res.ok) {
        snackbar.show({ message: res.error ?? 'Could not add member' });
      } else {
        snackbar.show({ message: `${rawInput.name} added` });
      }
      return;
    }

    const raw = newMemberInput.trim();
    if (!raw) return;
    if (raw.length > 60) {
      snackbar.show({ message: 'Member name must be 60 characters or fewer.' });
      return;
    }
    setManualMemberName(raw);
    setManualMemberContact('');
    setManualMemberId('');
    setShowManualContactForm(true);
    setNewMemberInput('');
  };

  const handleCommitManualMember = () => {
    const name = manualMemberName.trim();
    if (!name) {
      setMemberAddError('Enter the member’s name.');
      return;
    }
    const parsed = createMemberDraftFromInput(manualMemberContact.trim());
    if (!parsed.email && !parsed.phone) {
      setMemberAddError('Enter a valid phone number or email address.');
      return;
    }
    const draft = { ...parsed, id: manualMemberId || parsed.id, name };
    const res = addGroupMemberManually(group.id, draft);
    if (!res.ok) {
      setMemberAddError(res.error ?? 'Could not add member');
      return;
    }
    upsertPersonInStore(draft);
    setManualMemberName('');
    setManualMemberContact('');
    setManualMemberId('');
    setShowManualContactForm(false);
    setMemberAddError('');
    snackbar.show({ message: `${draft.name} added` });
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
      setManualMemberName(fullName ?? '');
      setManualMemberContact(email || phone || '');
      setManualMemberId(`contact:${contact.id}`);
      setShowManualContactForm(true);
      setMemberAddError('');
    } catch {
      snackbar.show({ message: 'Could not open phone contacts' });
    }
  };

  const handleRecordPayment = (
    memberStatus: MemberContributionStatus,
    kobo: number,
    state: 'confirmed' | 'pending' = 'confirmed',
  ) => {
    const res = recordContributionPayment({
      groupId: group.id,
      memberId: memberStatus.member.id,
      amountKobo: kobo,
      method: paymentMethod,
      state,
      recordedBy: state === 'pending' ? 'member' : 'owner',
    });
    if (!res.ok) {
      setPaymentError(res.error ?? 'Could not record payment.');
      return;
    }
    if (state === 'confirmed' && memberStatus.paidKobo + kobo >= memberStatus.partKobo) {
      setLandedMemberId(memberStatus.member.id);
      setLandKey((k) => k + 1);
    }
    setSelectedMemberId(null);
    snackbar.show({
      message:
        state === 'pending'
          ? `Pending claim logged for ${memberStatus.member.name}`
          : `Recorded ${formatNaira(kobo)} from ${memberStatus.member.name}`,
    });
  };

  const isComplete =
    summary.expectedPoolKobo > 0 && summary.raisedKobo >= summary.expectedPoolKobo;
  const shortfallRecipients = summary.memberStatuses.filter(
    (status) => status.contributes && !status.isOwner,
  ).length;

  return (
    <Screen>
      <Stack.Screen options={{ title: group.name }} />

      <View style={styles.container}>
        <Card padding="lg">
          <View style={styles.heroTop}>
            <Avatar name={group.name} />
            <View style={styles.heroTitleCol}>
              <Text variant="title" numberOfLines={1}>
                {group.name}
              </Text>
              <Text variant="bodySm" color="textSoft">
                {group.contributionMode === 'fixed_target' ? 'Fixed target' : 'Fixed amount'} ·{' '}
                {group.members.length}
                {group.type === 'contributions'
                  ? ` of ${group.intendedMemberCount ?? group.members.length} members`
                  : ' members'}{' '}/{' '}
                {formatNaira(summary.perPersonKobo)}
              </Text>
            </View>
            <StatusPill
              status={
                group.closed
                  ? 'part'
                  : isComplete
                    ? 'paid'
                    : !summary.collectingOpen
                      ? 'pending'
                      : 'part'
              }
              label={
                group.closed
                  ? 'Closed'
                  : isComplete
                    ? 'PAID'
                    : !summary.collectingOpen
                      ? 'Unlocked'
                      : `${summary.progressPercent}%`
              }
            />
          </View>

          {group.description ? (
            <Text variant="bodySm" color="textSoft" style={styles.description}>
              {group.description}
            </Text>
          ) : null}

          <View style={styles.heroAmountBlock}>
            <Text variant="caption" color="textMute">
              Raised so far ({summary.progressPercent}%)
            </Text>
            <Amount kobo={summary.raisedKobo} size="hero" />
            <Text variant="bodySm" color="textSoft">
              of {formatNaira(summary.expectedPoolKobo)} expected pool
              {!summary.collectingOpen && group.contributionMode === 'fixed_target'
                ? ' · share may change before lock'
                : ''}
            </Text>
            {summary.extraAboveTargetKobo > 0 ? (
              <Text variant="caption" color="textMute">
                {formatNaira(summary.extraAboveTargetKobo)} above{' '}
                {formatNaira(group.targetKobo)} target from whole-naira rounding
              </Text>
            ) : null}
          </View>

          <View style={styles.progressTrackLg}>
            <View
              style={[
                styles.progressFillLg,
                {
                  width: `${Math.max(summary.progressPercent, summary.raisedKobo > 0 ? 5 : 0)}%`,
                  backgroundColor: isComplete ? theme.colors.settled : theme.colors.primary,
                },
              ]}
            />
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCol}>
              <Text variant="caption" color="textMute">
                Expected
              </Text>
              <Amount kobo={summary.expectedPoolKobo} size="md" />
              <Text variant="caption" color="textMute">
                {summary.contributorCount} contributors
              </Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text variant="caption" color="textMute">
                Paid
              </Text>
              <Amount kobo={summary.raisedKobo} size="md" />
              <Text variant="caption" color="textMute">
                {summary.paidCount}/{summary.contributorCount} settled
              </Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text variant="caption" color="textMute">
                Outstanding
              </Text>
              <Amount
                kobo={summary.outstandingKobo}
                size="md"
                color={summary.outstandingKobo > 0 ? 'due' : 'text'}
              />
              <Text variant="caption" color="textMute">
                {summary.unpaidCount} remaining
              </Text>
            </View>
          </View>

          {group.dueDate ? (
            <View style={styles.dueRow}>
              <DueLabel due={new Date(group.dueDate)} />
            </View>
          ) : null}

          <View style={styles.actionRow}>
            {group.contributionMode === 'fixed_target' && !group.closed ? (
              !group.locked ? (
                <Button
                  label="Lock list & open payments"
                  size="sm"
                  icon="check"
                  onPress={handleToggleLock}
                />
              ) : summary.canUnlockOrEditMembers ? (
                <Button
                  label="Unlock list"
                  size="sm"
                  variant="outline"
                  onPress={handleToggleLock}
                />
              ) : null
            ) : null}

            {summary.collectingOpen && summary.unpaidCount > 0 ? (
              <Button
                label="Remind unpaid"
                size="sm"
                variant="secondary"
                icon="bell"
                onPress={() =>
                  setReminderTarget({
                    memberName: `${summary.unpaidCount} unpaid ${
                      summary.unpaidCount === 1 ? 'member' : 'members'
                    }`,
                    amountKobo: summary.perPersonKobo,
                    isBulk: true,
                    contactDetails: summary.memberStatuses
                      .filter((status) => status.remainingKobo > 0)
                      .flatMap((status) => {
                        const detail = status.member.phone ?? status.member.email;
                        return detail ? [detail] : [];
                      }),
                  })
                }
              />
            ) : null}

            {group.locked &&
            summary.targetShortfallKobo > 0 &&
            group.shortfallSharedKobo !== summary.targetShortfallKobo &&
            shortfallRecipients > 0 ? (
              <Button
                label={`${group.shortfallSharedKobo ? 'Update' : 'Share'} shortfall (${formatNaira(summary.targetShortfallKobo)})`}
                size="sm"
                variant="outline"
                icon="people"
                onPress={async () => {
                  const shortfall = summary.targetShortfallKobo;
                  const ok = await confirm({
                    title: 'Share the remaining shortfall?',
                    message: `Split ${formatNaira(shortfall)} equally across ${shortfallRecipients} other members. Members who have already paid will receive an additional amount to pay.`,
                    confirmLabel: 'Share shortfall',
                  });
                  if (!ok) return;
                  const result = shareContributionShortfall(group.id);
                  snackbar.show({
                    message: result.ok
                      ? `Shared ${formatNaira(shortfall)} across ${shortfallRecipients} members`
                      : (result.error ?? 'Could not share the shortfall'),
                  });
                }}
              />
            ) : null}

            <Button
              label="Invite link"
              size="sm"
              variant="secondary"
              icon="share"
              onPress={handleInvite}
            />
          </View>
        </Card>

        <SegmentedControl
          label="Savings pool sections"
          options={POOL_TABS}
          value={tab}
          onChange={setTab}
        />

        {tab === 'members' ? (
          <View style={styles.section}>
            <View style={styles.filterPills}>
              {(
                [
                  { key: 'all', label: `All (${summary.memberStatuses.length})` },
                  { key: 'unpaid', label: `Unpaid (${summary.unpaidCount})` },
                  { key: 'paid', label: `Paid (${summary.paidCount})` },
                  ...(summary.pendingCount > 0
                    ? [{ key: 'pending' as const, label: `Pending (${summary.pendingCount})` }]
                    : []),
                ] as const
              ).map((f) => {
                const active = memberFilter === f.key;
                return (
                  <Pressable
                    key={f.key}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    onPress={() => setMemberFilter(f.key)}
                    style={[styles.filterPill, active && styles.filterPillActive]}
                  >
                    <Text variant="labelSm" color={active ? 'textOnPrimary' : 'textSoft'}>
                      {f.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Card padding="none" divided>
              {filteredMembers.map((item) => {
                const { member, isOwner, contributes, partKobo, paidKobo, pendingKobo, remainingKobo, pillStatus } =
                  item;

                let subtitle = '';
                if (isOwner && !contributes) {
                  subtitle = 'Owner · holds pool · not contributing';
                } else if (!summary.collectingOpen && !group.closed) {
                  subtitle = `About ${formatNaira(partKobo)} · lock list to collect`;
                } else if (pillStatus === 'paid') {
                  subtitle = `Paid ${formatNaira(paidKobo)} in full`;
                } else if (pendingKobo > 0) {
                  subtitle = `Claimed ${formatNaira(pendingKobo)} · tap to confirm`;
                } else if (pillStatus === 'part') {
                  subtitle = `Paid ${formatNaira(paidKobo)} · ${formatNaira(remainingKobo)} left`;
                } else {
                  subtitle = `Yet to pay ${formatNaira(remainingKobo)}`;
                }

                const justLanded = landedMemberId === member.id && pillStatus === 'paid';

                return (
                  <ListRow
                    key={member.id}
                    title={isOwner ? 'You' : member.name}
                    subtitle={subtitle}
                    leading={<Avatar name={member.name} />}
                    trailing={
                      contributes ? (
                        <>
                          <Amount
                            kobo={pillStatus === 'paid' ? paidKobo : remainingKobo}
                            size="sm"
                            color={
                              pillStatus === 'paid'
                                ? 'textMute'
                                : pillStatus === 'owes'
                                  ? 'due'
                                  : 'text'
                            }
                          />
                          <StatusPill
                            key={justLanded ? `land-${landKey}` : pillStatus}
                            status={pillStatus}
                            label={
                              pillStatus === 'paid'
                                ? 'PAID'
                                : pillStatus === 'pending'
                                  ? 'Pending'
                                  : pillStatus === 'part'
                                    ? 'Part'
                                    : 'Unpaid'
                            }
                            land={justLanded}
                          />
                        </>
                      ) : (
                        <StatusPill status="part" label="Host" />
                      )
                    }
                    chevron={contributes}
                    onPress={contributes ? () => openMemberSheet(item) : undefined}
                  />
                );
              })}
            </Card>

            {canAddMembers ? (
              <Card padding="md">
                <View style={styles.addMemberBlock}>
                  <Text variant="titleSm">
                    {group.locked ? 'Manually add member for remaining target' : 'Add members'}
                  </Text>
                  {group.locked ? (
                    <Text variant="bodySm" color="textSoft">
                      This adds the member at the locked contribution amount. Invite links stay closed.
                    </Text>
                  ) : null}
                  {suggestedContacts.length > 0 ? (
                    <View style={styles.chipWrap}>
                      {suggestedContacts.map((c) => (
                        <Pressable
                          key={c.id}
                          accessibilityRole="button"
                          onPress={() =>
                            handleAddMember({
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
                        label="Member name"
                        placeholder="Enter their name"
                        value={newMemberInput}
                        onChangeText={setNewMemberInput}
                        onSubmitEditing={() => handleAddMember()}
                        returnKeyType="done"
                      />
                    </View>
                    <Button
                      label="Add"
                      size="sm"
                      variant="secondary"
                      icon="add"
                      onPress={() => handleAddMember()}
                      disabled={!newMemberInput.trim()}
                    />
                  </View>
                  <Button
                    label="Pick from phone contacts"
                    size="sm"
                    variant="secondary"
                    icon="people"
                    onPress={handlePickContact}
                  />
                  {showManualContactForm ? (
                    <Card padding="md">
                      <View style={styles.addMemberBlock}>
                        <Text variant="titleSm">Add contact details</Text>
                        <TextField
                          label="Name"
                          placeholder="Member name"
                          value={manualMemberName}
                          onChangeText={setManualMemberName}
                          autoCapitalize="words"
                        />
                        <TextField
                          label="Phone number or email"
                          placeholder="Required for reminders"
                          value={manualMemberContact}
                          onChangeText={setManualMemberContact}
                          autoCapitalize="none"
                        />
                        {memberAddError ? (
                          <Text variant="bodySm" color="error" accessibilityRole="alert">
                            {memberAddError}
                          </Text>
                        ) : null}
                        <Button
                          label="Add member"
                          variant="secondary"
                          onPress={handleCommitManualMember}
                        />
                      </View>
                    </Card>
                  ) : null}
                </View>
              </Card>
            ) : !group.closed && group.contributionMode === 'fixed_target' && group.locked ? (
              <Card padding="md">
                <Text variant="bodySm" color="textSoft">
                  Member list is locked so everyone’s contribution stays fixed at{' '}
                  {formatNaira(summary.perPersonKobo)}.
                  {summary.canUnlockOrEditMembers
                    ? ' Tap "Unlock list" above if you need to add or remove someone before recording payments.'
                    : ''}
                </Text>
              </Card>
            ) : null}
          </View>
        ) : tab === 'activity' ? (
          <View style={styles.section}>
            <Text variant="title" accessibilityRole="header">
              Recorded payments
            </Text>
            {group.payments.length > 0 ? (
              <Card padding="none" divided>
                {group.payments.map((payment) => {
                  const member = group.members.find((m) => m.id === payment.memberId);
                  const memberName = member?.name ?? 'Member';
                  const isPending = payment.state === 'pending';
                  return (
                    <View key={payment.id} style={styles.paymentItem}>
                      <ListRow
                        title={memberName}
                        subtitle={`${payment.method.toUpperCase()} · ${formatRelative(payment.createdAt)}${
                          isPending ? ' · awaiting confirmation' : ''
                        }`}
                        leading={<Avatar name={memberName} size="sm" />}
                        trailing={
                          <>
                            <Amount kobo={payment.amountKobo} size="sm" />
                            <StatusPill
                              status={isPending ? 'pending' : 'paid'}
                              label={isPending ? 'Pending' : 'PAID'}
                            />
                          </>
                        }
                      />
                      <View style={styles.paymentItemActions}>
                        {isPending ? (
                          <>
                            <Button
                              label="Confirm"
                              size="sm"
                              icon="check"
                              onPress={() => {
                                confirmContributionPayment(group.id, payment.id);
                                setLandedMemberId(payment.memberId);
                                setLandKey((k) => k + 1);
                                snackbar.show({ message: `Confirmed ${memberName}’s payment` });
                              }}
                            />
                            <Button
                              label="Reject"
                              size="sm"
                              variant="danger"
                              onPress={() => {
                                undoOrRejectContributionPayment(group.id, payment.id);
                                snackbar.show({ message: 'Pending payment rejected' });
                              }}
                            />
                          </>
                        ) : (
                          <Button
                            label="Undo"
                            size="sm"
                            variant="ghost"
                            onPress={() => {
                              undoOrRejectContributionPayment(group.id, payment.id);
                              snackbar.show({ message: 'Payment undone' });
                            }}
                          />
                        )}
                      </View>
                    </View>
                  );
                })}
              </Card>
            ) : (
              <Card padding="md">
                <Text variant="bodySm" color="textSoft">
                  No member payments recorded yet. Tap any member on the Members tab to log or
                  confirm their contribution.
                </Text>
              </Card>
            )}
          </View>
        ) : (
          <View style={styles.section}>
            <Card padding="none" divided dividerInset="text">
              <ListRow
                title="Contribution type"
                subtitle={
                  group.contributionMode === 'fixed_target'
                    ? `Fixed target (${formatNaira(group.targetKobo)}) divided among ${summary.contributorCount} contributors`
                    : `Fixed amount (${formatNaira(summary.perPersonKobo)} per contributor)`
                }
              />
              <ListRow
                title="Each contributor’s part"
                subtitle={
                  summary.extraAboveTargetKobo > 0
                    ? `Rounded up to whole naira (+${formatNaira(summary.extraAboveTargetKobo)} pool buffer)`
                    : 'Exact naira amount per contributor'
                }
                trailing={<Amount kobo={summary.perPersonKobo} size="sm" />}
              />
              <ListRow
                title="Pool holder"
                subtitle="You (Owner) receive contributions directly into your verified bank account"
              />
              <ListRow
                title="Invite link"
                subtitle="Share with members on WhatsApp or SMS"
                trailing={
                  <Text variant="mono" color="textSoft">
                    mobile:///g/{group.inviteCode}
                  </Text>
                }
                onPress={handleInvite}
              />
            </Card>

            <View style={styles.rulesActions}>
              <Button
                label={group.closed ? 'Reopen savings pool' : 'Close savings pool'}
                variant="outline"
                block
                onPress={() => {
                  const res = toggleGroupClosed(group.id);
                  if (!res.ok) {
                    snackbar.show({ message: res.error ?? 'Could not update pool status' });
                    return;
                  }
                  snackbar.show({
                    message: group.closed ? 'Savings pool reopened' : 'Savings pool closed',
                  });
                }}
              />

              {group.payments.length === 0 ? (
                <Button
                  label="Delete group"
                  variant="danger"
                  block
                  icon="trash"
                  onPress={async () => {
                    const ok = await confirm({
                      title: `Delete "${group.name}"?`,
                      message: 'No payments have been recorded yet. This cannot be undone.',
                      confirmLabel: 'Delete group',
                      destructive: true,
                    });
                    if (ok) {
                      const res = deleteGroupFromStore(group.id);
                      if (res.ok) {
                        snackbar.show({ message: 'Group deleted' });
                        router.replace('/(tabs)/groups');
                      } else {
                        snackbar.show({ message: res.error ?? 'Could not delete group' });
                      }
                    }
                  }}
                />
              ) : null}
            </View>
          </View>
        )}
      </View>

      {/* Member Contribution & Actions Sheet */}
      <Sheet
        open={!!selectedStatus}
        onClose={() => setSelectedMemberId(null)}
        title={selectedStatus?.member.name}
        description={
          selectedStatus
            ? `Part: ${formatNaira(selectedStatus.partKobo)} · Paid: ${formatNaira(selectedStatus.paidKobo)} · Left: ${formatNaira(selectedStatus.remainingKobo)}`
            : undefined
        }
      >
        {selectedStatus ? (
          <View style={styles.sheetBody}>
            {/* Pending payments waiting for owner confirmation */}
            {group.payments
              .filter((p) => p.memberId === selectedStatus.member.id && p.state === 'pending')
              .map((pendingPay) => (
                <Card key={pendingPay.id} padding="md">
                  <View style={styles.pendingBox}>
                    <Text variant="titleSm">
                      Pending claim: {formatNaira(pendingPay.amountKobo)}
                    </Text>
                    <Text variant="bodySm" color="textSoft">
                      {selectedStatus.member.name} marked this as paid via{' '}
                      {pendingPay.method}. Confirm once you see the credit.
                    </Text>
                    <View style={styles.actionRow}>
                      <Button
                        label="Confirm payment"
                        size="sm"
                        icon="check"
                        onPress={() => {
                          confirmContributionPayment(group.id, pendingPay.id);
                          setLandedMemberId(selectedStatus.member.id);
                          setLandKey((k) => k + 1);
                          setSelectedMemberId(null);
                          snackbar.show({
                            message: `Confirmed ${formatNaira(pendingPay.amountKobo)} from ${selectedStatus.member.name}`,
                          });
                        }}
                      />
                      <Button
                        label="Reject"
                        size="sm"
                        variant="danger"
                        onPress={() => {
                          undoOrRejectContributionPayment(group.id, pendingPay.id);
                          snackbar.show({ message: 'Rejected pending claim' });
                        }}
                      />
                    </View>
                  </View>
                </Card>
              ))}

            {/* Record full or partial payment */}
            {summary.collectingOpen &&
            selectedStatus.remainingKobo - selectedStatus.pendingKobo > 0 ? (
              <View style={styles.sheetSection}>
                <Button
                  label={`Mark full balance paid (${formatNaira(
                    selectedStatus.remainingKobo - selectedStatus.pendingKobo,
                  )})`}
                  block
                  icon="check"
                  onPress={() =>
                    handleRecordPayment(
                      selectedStatus,
                      selectedStatus.remainingKobo - selectedStatus.pendingKobo,
                      'confirmed',
                    )
                  }
                />

                <Card padding="md">
                  <View style={styles.partialBlock}>
                    <Text variant="titleSm">Or record a partial / custom payment</Text>
                    <SegmentedControl
                      label="Payment method"
                      options={PAYMENT_METHODS}
                      value={paymentMethod}
                      onChange={setPaymentMethod}
                    />
                    <TextField
                      label="Amount received"
                      prefix="₦"
                      placeholder="0"
                      keyboardType="decimal-pad"
                      value={paymentAmountInput}
                      onChangeText={(v) => {
                        setPaymentAmountInput(v.replace(/[^\d.]/g, ''));
                        if (paymentError) setPaymentError('');
                      }}
                    />
                    {paymentError ? (
                      <Text variant="caption" color="error">
                        {paymentError}
                      </Text>
                    ) : null}
                    <View style={styles.actionRow}>
                      <Button
                        label="Record confirmed"
                        size="sm"
                        variant="secondary"
                        onPress={() =>
                          handleRecordPayment(
                            selectedStatus,
                            Math.round((Number(paymentAmountInput) || 0) * 100),
                            'confirmed',
                          )
                        }
                      />
                      <Button
                        label="Log as pending"
                        size="sm"
                        variant="outline"
                        onPress={() =>
                          handleRecordPayment(
                            selectedStatus,
                            Math.round((Number(paymentAmountInput) || 0) * 100),
                            'pending',
                          )
                        }
                      />
                    </View>
                  </View>
                </Card>
              </View>
            ) : !summary.collectingOpen && !group.closed ? (
              <Card padding="md">
                <Text variant="bodySm" color="textSoft">
                  Lock the member list first to start recording payments for this fixed-target
                  pool.
                </Text>
              </Card>
            ) : null}

            {/* Previous confirmed payments for this member */}
            {group.payments.some(
              (p) => p.memberId === selectedStatus.member.id && p.state === 'confirmed',
            ) ? (
              <View style={styles.sheetSection}>
                <Text variant="labelSm" color="textSoft">
                  Payment history
                </Text>
                <Card padding="none" divided dividerInset="text">
                  {group.payments
                    .filter(
                      (p) =>
                        p.memberId === selectedStatus.member.id && p.state === 'confirmed',
                    )
                    .map((p) => (
                      <ListRow
                        key={p.id}
                        title={formatNaira(p.amountKobo)}
                        subtitle={`${p.method.toUpperCase()} · ${formatRelative(p.createdAt)}`}
                        trailing={
                          <Button
                            label="Undo"
                            size="sm"
                            variant="ghost"
                            onPress={() => {
                              undoOrRejectContributionPayment(group.id, p.id);
                              snackbar.show({ message: 'Payment undone' });
                            }}
                          />
                        }
                      />
                    ))}
                </Card>
              </View>
            ) : null}

            <View style={styles.actionRow}>
              {selectedStatus.remainingKobo > 0 && summary.collectingOpen ? (
                <Button
                  label={`Remind ${selectedStatus.member.name}`}
                  variant="secondary"
                  size="sm"
                  icon="bell"
                  onPress={() => {
                    const targetMember = selectedStatus;
                    setSelectedMemberId(null);
                    setReminderTarget({
                      memberName: targetMember.member.name,
                      amountKobo: targetMember.remainingKobo,
                      isBulk: false,
                      contactDetails: [
                        targetMember.member.phone ?? targetMember.member.email,
                      ].filter((detail): detail is string => !!detail),
                    });
                  }}
                />
              ) : null}

              {canAddMembers &&
              !group.payments.some((p) => p.memberId === selectedStatus.member.id) ? (
                <Button
                  label="Remove from group"
                  variant="danger"
                  size="sm"
                  icon="trash"
                  onPress={() => {
                    const res = removeGroupMember(group.id, selectedStatus.member.id);
                    if (!res.ok) {
                      setPaymentError(res.error ?? 'Cannot remove member');
                      return;
                    }
                    setSelectedMemberId(null);
                    snackbar.show({ message: `${selectedStatus.member.name} removed` });
                  }}
                />
              ) : null}
            </View>
          </View>
        ) : null}
      </Sheet>

      {/* Tone-aware Reminder Sheet */}
      <Sheet
        open={!!reminderTarget}
        onClose={() => setReminderTarget(null)}
        title={reminderTarget ? `Remind ${reminderTarget.memberName}` : 'Send reminder'}
        description="Choose a tone, then share the reminder with the member’s saved contact."
        footer={
          reminderTarget ? (
            <Button
              label="Send reminder"
              block
              icon="bell"
              arrow
              onPress={async () => {
                const target = reminderTarget;
                const body = formatReminderPreview({
                  tone: reminderTone,
                  memberName: target.isBulk ? 'everyone' : target.memberName,
                  groupName: group.name,
                  amountFormatted: formatNaira(target.amountKobo),
                });
                const recipients = target.contactDetails?.length
                  ? `\n\nContact: ${target.contactDetails.join(', ')}`
                  : '';
                try {
                  await Share.share({ message: `${body}${recipients}` });
                  setReminderTarget(null);
                } catch {
                  snackbar.show({ message: 'Could not open the share options.' });
                }
              }}
            />
          ) : undefined
        }
      >
        {reminderTarget ? (
          <View style={styles.sheetSection}>
            <SegmentedControl
              label="Reminder tone"
              options={REMINDER_TONES}
              value={reminderTone}
              onChange={setReminderTone}
            />
            <Card padding="md">
              <Text variant="caption" color="textMute">
                Message preview
              </Text>
              <Text variant="bodySm" color="text">
                {formatReminderPreview({
                  tone: reminderTone,
                  memberName: reminderTarget.isBulk ? 'everyone' : reminderTarget.memberName,
                  groupName: group.name,
                  amountFormatted: formatNaira(reminderTarget.amountKobo),
                })}
              </Text>
            </Card>
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}

function ExpenseGroupView({ group }: { group: GroupRecord }) {
  const styles = useStyles();
  const snackbar = useSnackbar();
  const confirm = useConfirm();
  const { expenses, people } = useExpensesStore();

  const [tab, setTab] = useState<ExpenseGroupTab>('expenses');
  const [newMemberInput, setNewMemberInput] = useState('');
  const [newMemberContact, setNewMemberContact] = useState('');
  const [showMemberContactForm, setShowMemberContactForm] = useState(false);
  const [memberContactError, setMemberContactError] = useState('');
  const [selectedExpense, setSelectedExpense] = useState<ExpenseRecord | null>(null);

  const summary = useMemo(
    () => computeExpenseGroupSummary(group, expenses),
    [expenses, group],
  );

  const groupExpenses = useMemo(
    () =>
      expenses.filter(
        (exp) =>
          exp.groupId === group.id ||
          (!!exp.groupName &&
            exp.groupName.trim().toLowerCase() === group.name.trim().toLowerCase()),
      ),
    [expenses, group.id, group.name],
  );

  const resolveMemberName = (memberId: string) => {
    if (memberId === 'you') return 'You';
    return (
      group.members.find((m) => m.id === memberId)?.name ??
      people.find((p) => p.id === memberId)?.name ??
      'Member'
    );
  };

  const handleInvite = async () => {
    const msg = `Join "${group.name}" expense group on Poola: mobile:///g/${group.inviteCode}`;
    try {
      await Share.share({ message: msg });
    } catch {
      snackbar.show({ message: `Invite link: mobile:///g/${group.inviteCode}` });
    }
  };

  const handleAddMember = () => {
    if (!showMemberContactForm) {
      const rawName = newMemberInput.trim();
      if (!rawName) return;
      if (rawName.length > 60) {
        setMemberContactError('Member name must be 60 characters or fewer.');
        return;
      }
      setNewMemberInput(rawName);
      setNewMemberContact('');
      setShowMemberContactForm(true);
      setMemberContactError('');
      return;
    }
    const memberName = newMemberInput.trim();
    const address = createMemberDraftFromInput(newMemberContact.trim());
    if (!memberName) {
      setMemberContactError('Enter the member’s name.');
      return;
    }
    if (!address.email && !address.phone) {
      setMemberContactError('Enter a valid phone number or email address.');
      return;
    }
    const draft = { ...address, name: memberName };
    const res = addGroupMember(group.id, draft);
    if (!res.ok) {
      setMemberContactError(res.error ?? 'Could not add member');
      return;
    }
    upsertPersonInStore(draft);
    setNewMemberInput('');
    setNewMemberContact('');
    setShowMemberContactForm(false);
    setMemberContactError('');
    snackbar.show({ message: `${memberName} added to ${group.name}` });
  };

  const yourNet = summary.yourNetKobo;

  return (
    <Screen
      footer={
        !group.closed ? (
          <Button
            label="Log group expense"
            icon="add"
            block
            arrow
            onPress={() =>
              router.push({
                pathname: '/add-expense',
                params: { groupId: group.id, groupName: group.name },
              })
            }
          />
        ) : undefined
      }
    >
      <Stack.Screen options={{ title: group.name }} />

      <View style={styles.container}>
        <Card padding="lg">
          <View style={styles.heroTop}>
            <Avatar name={group.name} />
            <View style={styles.heroTitleCol}>
              <Text variant="title" numberOfLines={1}>
                {group.name}
              </Text>
              <Text variant="bodySm" color="textSoft">
                Expense group · {group.members.length} members · {summary.expenseCount}{' '}
                {summary.expenseCount === 1 ? 'expense' : 'expenses'}
              </Text>
            </View>
            <StatusPill
              status={group.closed ? 'part' : yourNet === 0 ? 'paid' : 'owes'}
              label={
                group.closed
                  ? 'Closed'
                  : yourNet > 0
                    ? 'Owes you'
                    : yourNet < 0
                      ? 'You owe'
                      : 'PAID'
              }
            />
          </View>

          {group.description ? (
            <Text variant="bodySm" color="textSoft" style={styles.description}>
              {group.description}
            </Text>
          ) : null}

          <View style={styles.heroAmountBlock}>
            <Text variant="caption" color="textMute">
              {yourNet > 0
                ? 'Your overall balance (owed to you)'
                : yourNet < 0
                  ? 'Your overall balance (you owe)'
                  : 'Your overall balance in this group'}
            </Text>
            <Amount
              kobo={Math.abs(yourNet)}
              size="hero"
              color={yourNet < 0 ? 'due' : yourNet === 0 ? 'textMute' : 'text'}
            />
            <Text variant="bodySm" color="textSoft">
              Total group spend: {formatNaira(summary.totalSpendKobo)}
            </Text>
          </View>

          {group.dueDate ? (
            <View style={styles.dueRow}>
              <DueLabel due={new Date(group.dueDate)} />
            </View>
          ) : null}

          <View style={styles.actionRow}>
            <Button
              label="Settle up"
              size="sm"
              variant="secondary"
              icon="check"
              onPress={() => setTab('settle')}
            />
            <Button
              label="Invite link"
              size="sm"
              variant="secondary"
              icon="share"
              onPress={handleInvite}
            />
          </View>
        </Card>

        <SegmentedControl
          label="Expense group sections"
          options={EXPENSE_GROUP_TABS}
          value={tab}
          onChange={setTab}
        />

        {tab === 'expenses' ? (
          <View style={styles.section}>
            <Text variant="title" accessibilityRole="header">
              Group expenses
            </Text>
            {groupExpenses.length > 0 ? (
              <Card padding="none" divided dividerInset="text">
                {groupExpenses.map((exp) => {
                  const payerNames = exp.payers
                    .filter((p) => p.amountKobo > 0)
                    .map((p) => resolveMemberName(p.personId));
                  const paidByYou = exp.payers
                    .filter((p) => p.personId === 'you')
                    .reduce((s, p) => s + p.amountKobo, 0);
                  const yourShare = exp.shares
                    .filter((s) => s.personId === 'you')
                    .reduce((s, sh) => s + sh.amountKobo, 0);
                  const yourDelta = paidByYou - yourShare;

                  return (
                    <ListRow
                      key={exp.id}
                      title={`${exp.description} · ${formatNaira(exp.totalKobo)}`}
                      subtitle={`${payerNames.join(' & ')} paid · ${formatDate(exp.occurredAt)}`}
                      trailing={
                        <>
                          <Amount
                            kobo={Math.abs(yourDelta)}
                            size="sm"
                            color={yourDelta < 0 ? 'due' : yourDelta === 0 ? 'textMute' : 'text'}
                          />
                          <StatusPill
                            status={yourDelta === 0 ? 'part' : 'owes'}
                            label={
                              yourDelta > 0
                                ? 'You lent'
                                : yourDelta < 0
                                  ? 'You owe'
                                  : 'Even'
                            }
                          />
                        </>
                      }
                      onPress={() => setSelectedExpense(exp)}
                    />
                  );
                })}
              </Card>
            ) : (
              <Card padding="md">
                <Text variant="bodySm" color="textSoft">
                  No expenses logged in {group.name} yet. Tap &ldquo;Log group expense&rdquo;
                  below to split the first cost with everyone preselected.
                </Text>
              </Card>
            )}
          </View>
        ) : tab === 'balances' ? (
          <View style={styles.section}>
            <Text variant="title" accessibilityRole="header">
              Member balances
            </Text>
            <Card padding="none" divided>
              {group.members.map((member) => {
                const net = summary.netByMember[member.id] ?? 0;
                const isYou = member.id === 'you';
                return (
                  <ListRow
                    key={member.id}
                    title={isYou ? 'You' : member.name}
                    subtitle={
                      net > 0
                        ? `Gets back ${formatNaira(net)}`
                        : net < 0
                          ? `Owes ${formatNaira(Math.abs(net))}`
                          : 'Settled up in group'
                    }
                    leading={<Avatar name={member.name} />}
                    trailing={
                      <>
                        <Amount
                          kobo={Math.abs(net)}
                          size="sm"
                          color={net < 0 ? 'due' : net === 0 ? 'textMute' : 'text'}
                        />
                        <StatusPill
                          status={net === 0 ? 'paid' : 'owes'}
                          label={net > 0 ? 'Owed' : net < 0 ? 'Owes' : 'PAID'}
                        />
                      </>
                    }
                  />
                );
              })}
            </Card>

            {!group.closed ? (
              <Card padding="md">
                <View style={styles.addMemberBlock}>
                  <Text variant="titleSm">Add member to group</Text>
                  <View style={styles.addRow}>
                    <View style={styles.addInput}>
                      <TextField
                        label="Member name"
                        placeholder="Enter their name"
                        value={newMemberInput}
                        onChangeText={setNewMemberInput}
                        onSubmitEditing={handleAddMember}
                      />
                    </View>
                    <Button
                      label={showMemberContactForm ? 'Add member' : 'Next'}
                      size="sm"
                      variant="secondary"
                      icon="add"
                      onPress={handleAddMember}
                      disabled={!newMemberInput.trim()}
                    />
                  </View>
                  {showMemberContactForm ? (
                    <View style={styles.addMemberBlock}>
                      <TextField
                        label="Phone number or email"
                        placeholder="Required for group updates"
                        value={newMemberContact}
                        onChangeText={(value) => {
                          setNewMemberContact(value);
                          setMemberContactError('');
                        }}
                        autoCapitalize="none"
                      />
                      {memberContactError ? (
                        <Text variant="bodySm" color="error" accessibilityRole="alert">
                          {memberContactError}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              </Card>
            ) : null}
          </View>
        ) : (
          <View style={styles.section}>
            <Card padding="none">
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: group.simplifyPayments }}
                onPress={() => toggleExpenseGroupSimplify(group.id)}
                style={styles.optionRow}
              >
                <View style={styles.optionCopy}>
                  <Text variant="titleSm">Simplify payments</Text>
                  <Text variant="bodySm" color="textMute">
                    {summary.usedSimplified
                      ? `Reduced from ${summary.directTransfers.length} direct payments to ${summary.simplifiedTransfers.length}`
                      : 'Uses fewer transfers whenever combining debts saves payments'}
                  </Text>
                </View>
                <View style={[styles.checkbox, group.simplifyPayments && styles.checked]}>
                  {group.simplifyPayments ? (
                    <Icon name="check" size={14} color="textOnPrimary" />
                  ) : null}
                </View>
              </Pressable>
            </Card>

            <Text variant="title" accessibilityRole="header">
              Recommended payments
            </Text>

            {summary.recommendedTransfers.length > 0 ? (
              <Card padding="none" divided>
                {summary.recommendedTransfers.map((tr, idx) => {
                  const fromName = resolveMemberName(tr.fromMemberId);
                  const toName = resolveMemberName(tr.toMemberId);
                  return (
                    <ListRow
                      key={`${tr.fromMemberId}-${tr.toMemberId}-${idx}`}
                      title={`${fromName} → ${toName}`}
                      subtitle={`Pays ${formatNaira(tr.amountKobo)}`}
                      leading={<Avatar name={fromName} size="sm" />}
                      trailing={
                        <Button
                          label="Record paid"
                          size="sm"
                          variant="secondary"
                          icon="check"
                          onPress={() => {
                            recordGroupSettlement({
                              groupId: group.id,
                              fromMemberId: tr.fromMemberId,
                              toMemberId: tr.toMemberId,
                              amountKobo: tr.amountKobo,
                            });
                            snackbar.show({
                              message: `Recorded ${formatNaira(tr.amountKobo)} from ${fromName} to ${toName}`,
                            });
                          }}
                        />
                      }
                    />
                  );
                })}
              </Card>
            ) : (
              <Card padding="md">
                <Text variant="bodySm" color="textSoft">
                  Everyone in {group.name} is completely settled up. No payments needed!
                </Text>
              </Card>
            )}

            {group.settlements.length > 0 ? (
              <View style={styles.section}>
                <Text variant="titleSm">Recorded settlements</Text>
                <Card padding="none" divided dividerInset="text">
                  {group.settlements.map((s) => (
                    <ListRow
                      key={s.id}
                      title={`${resolveMemberName(s.fromMemberId)} paid ${resolveMemberName(s.toMemberId)}`}
                      subtitle={formatRelative(s.createdAt)}
                      trailing={
                        <>
                          <Amount kobo={s.amountKobo} size="sm" color="textMute" />
                          <StatusPill status="paid" />
                        </>
                      }
                    />
                  ))}
                </Card>
              </View>
            ) : null}
          </View>
        )}
      </View>

      <Sheet
        open={!!selectedExpense}
        onClose={() => setSelectedExpense(null)}
        title={selectedExpense?.description}
        description={
          selectedExpense
            ? `${formatNaira(selectedExpense.totalKobo)} · ${formatDate(selectedExpense.occurredAt)}`
            : undefined
        }
        footer={
          selectedExpense ? (
            <Button
              label="Delete expense"
              variant="danger"
              block
              icon="trash"
              onPress={async () => {
                const targetId = selectedExpense.id;
                setSelectedExpense(null);
                const ok = await confirm({
                  title: 'Delete this group expense?',
                  message: 'Every member’s group balance will be updated.',
                  confirmLabel: 'Delete expense',
                  destructive: true,
                });
                if (ok) {
                  deleteExpenseFromStore(targetId);
                  snackbar.show({ message: 'Group expense deleted' });
                }
              }}
            />
          ) : undefined
        }
      >
        {selectedExpense ? (
          <Card padding="none" divided dividerInset="text">
            {selectedExpense.shares.map((share) => {
              const paidRow = selectedExpense.payers.find(
                (p) => p.personId === share.personId,
              );
              const delta = computePairwiseDeltaKobo(selectedExpense, share.personId);
              return (
                <ListRow
                  key={share.personId}
                  title={resolveMemberName(share.personId)}
                  subtitle={
                    paidRow && paidRow.amountKobo > 0
                      ? `Paid ${formatNaira(paidRow.amountKobo)} · Share ${formatNaira(share.amountKobo)}`
                      : `Share ${formatNaira(share.amountKobo)}${
                          delta !== 0 ? '' : ''
                        }`
                  }
                  trailing={<Amount kobo={share.amountKobo} size="sm" />}
                />
              );
            })}
          </Card>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  container: { gap: t.space.xl },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.sm,
  },
  heroTitleCol: {
    flex: 1,
    minWidth: 0,
    gap: t.space['3xs'],
  },
  description: {
    marginTop: t.space.sm,
  },
  heroAmountBlock: {
    marginTop: t.space.md,
    gap: t.space['2xs'],
  },
  progressTrackLg: {
    height: 10,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceMuted,
    overflow: 'hidden',
    marginTop: t.space.md,
  },
  progressFillLg: {
    height: '100%',
    borderRadius: t.radius.pill,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    gap: t.space.sm,
    marginTop: t.space.md,
    paddingTop: t.space.md,
    borderTopWidth: 1,
    borderTopColor: t.colors.line,
  },
  statCol: { flex: 1, gap: t.space['3xs'] },
  statDivider: { width: 1, backgroundColor: t.colors.line },
  dueRow: { marginTop: t.space.sm },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: t.space.xs,
    marginTop: t.space.md,
  },
  section: { gap: t.space.sm },
  filterPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: t.space.xs,
  },
  filterPill: {
    minHeight: 40,
    paddingHorizontal: t.space.md,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: t.colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillActive: {
    backgroundColor: t.colors.primary,
    borderColor: t.colors.primary,
  },
  addMemberBlock: { gap: t.space.sm },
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
  paymentItem: { paddingBottom: t.space.xs },
  paymentItemActions: {
    flexDirection: 'row',
    gap: t.space.xs,
    paddingLeft: t.space.md + 32 + t.space.sm,
    paddingRight: t.space.md,
  },
  rulesActions: { gap: t.space.xs, marginTop: t.space.sm },
  sheetBody: { gap: t.space.md },
  sheetSection: { gap: t.space.sm },
  pendingBox: { gap: t.space.xs },
  partialBlock: { gap: t.space.sm },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: t.space.md,
    paddingVertical: t.space.md,
    gap: t.space.md,
    minHeight: t.size.row,
  },
  optionCopy: { flex: 1, gap: t.space['3xs'] },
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
}));
