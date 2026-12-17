import { api, ApiError, setTokens } from '@/lib/api';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Platform, View } from 'react-native';

import {
  Avatar,
  Button,
  Card,
  Icon,
  ListRow,
  Screen,
  Sheet,
  Skeleton,
  SkeletonGroup,
  SkeletonRow,
  Text,
  TextField,
  useConfirm,
  useSnackbar,
} from '@/components/ui';
import { makeStyles, useTheme } from '@/theme';

import {
  formatPhone,
  fullName,
  updateName,
  useProfile,
  type SignInProvider,
} from './profile-store';

// TODO(phase 2): replace with the real profile query's loading state.
const isLoading = false;

const PROVIDERS: readonly { value: SignInProvider; label: string }[] = [
  { value: 'PHONE', label: 'Phone' },
  { value: 'GOOGLE', label: 'Google' },
  { value: 'APPLE', label: 'Apple' },
];

/** The signed-in person: details, payout account, sign-in methods, sign out. */
export function ProfileScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const profile = useProfile();
  const confirm = useConfirm();
  const snackbar = useSnackbar();

  const [nameSheetOpen, setNameSheetOpen] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [firstNameError, setFirstNameError] = useState<string>();
  const [lastNameError, setLastNameError] = useState<string>();

  const name = fullName(profile);
  const providers = PROVIDERS.filter((provider) => provider.value !== 'APPLE' || Platform.OS === 'ios');

  const openNameSheet = () => {
    setFirstName(profile.firstName);
    setLastName(profile.lastName);
    setFirstNameError(undefined);
    setLastNameError(undefined);
    setNameSheetOpen(true);
  };

  const saveName = () => {
    const first = firstName.trim();
    const last = lastName.trim();
    const nextFirstError = first ? undefined : 'Enter your first name';
    const nextLastError = last ? undefined : 'Enter your last name';
    setFirstNameError(nextFirstError);
    setLastNameError(nextLastError);
    if (nextFirstError || nextLastError) return;
    updateName(first, last);
    setNameSheetOpen(false);
    snackbar.show({ message: 'Name saved' });
  };

  const signOut = async () => {
    const ok = await confirm({
      title: 'Sign out?',
      message: "You'll need to sign in again.",
      confirmLabel: 'Sign out',
    });
    if (!ok) return;
    try {
      await api('/v1/auth/logout', { method: 'POST' });
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) {
        snackbar.show({ message: 'Could not sign out. Check your connection and retry.' });
        return;
      }
    }
    await setTokens(null);
    router.replace('/');
  };

  if (isLoading) return <ProfileSkeleton />;

  return (
    <Screen>
      <View style={styles.header}>
        <Avatar name={name} />
        <View style={styles.headerText}>
          <Text variant="title" numberOfLines={1}>
            {name}
          </Text>
          <View style={styles.phoneLine}>
            <Text variant="bodySm" color="textMute">
              {formatPhone(profile.phoneE164)}
            </Text>
            {profile.phoneVerified ? (
              <View style={styles.verified}>
                <Icon name="check" size={theme.size.iconSm} color="textSoft" />
                <Text variant="bodySm" color="textSoft">
                  Verified
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>

      <Section title="Your details">
        <Card padding="none" divided dividerInset="text">
          {profile.nameLocked ? (
            // TODO: confirm wording with team
            <ListRow
              title="Name"
              subtitle="Your name is confirmed and can't be changed here."
              trailing={<Icon name="lock" color="textMute" />}
            />
          ) : (
            <ListRow title="Name" subtitle={name} chevron onPress={openNameSheet} />
          )}
          {/* TODO(phase 3): change phone via OTP */}
          <ListRow title="Phone number" subtitle={formatPhone(profile.phoneE164)} />
        </Card>
      </Section>

      <Section title="Where you get paid">
        <Card padding="none" divided dividerInset="text">
          {profile.payoutAccount ? (
            // TODO(phase 3): replace account needs OTP
            <ListRow
              title={`${profile.payoutAccount.bankName} •••• ${profile.payoutAccount.accountLast4}`}
              subtitle={profile.payoutAccount.accountName}
              leading={<Icon name="bank" color="textSoft" />}
            />
          ) : (
            <ListRow
              title="No bank account yet"
              subtitle="Add one so people know where to pay you."
            />
          )}
        </Card>
      </Section>

      <Section title="How you sign in">
        <Card padding="none" divided dividerInset="text">
          {/* TODO(phase 3): link/unlink */}
          {providers.map((provider) => (
            <ListRow
              key={provider.value}
              title={provider.label}
              subtitle={profile.linkedProviders.includes(provider.value) ? 'Connected' : 'Not connected'}
            />
          ))}
        </Card>
      </Section>

      <View style={styles.actions}>
        <Button label="Sign out" variant="outline" block onPress={signOut} />
        {__DEV__ ? (
          <Button
            label="Open design system"
            variant="secondary"
            onPress={() => router.push('/design-system')}
          />
        ) : null}
      </View>

      <Sheet
        open={nameSheetOpen}
        onClose={() => setNameSheetOpen(false)}
        title="Edit your name"
        footer={<Button label="Save" block onPress={saveName} />}
      >
        <View style={styles.form}>
          <TextField
            label="First name"
            value={firstName}
            onChangeText={(text) => {
              setFirstName(text);
              if (firstNameError) setFirstNameError(undefined);
            }}
            error={firstNameError}
            autoCapitalize="words"
            autoComplete="given-name"
            textContentType="givenName"
            returnKeyType="next"
          />
          <TextField
            label="Last name"
            value={lastName}
            onChangeText={(text) => {
              setLastName(text);
              if (lastNameError) setLastNameError(undefined);
            }}
            error={lastNameError}
            autoCapitalize="words"
            autoComplete="family-name"
            textContentType="familyName"
            returnKeyType="done"
            onSubmitEditing={saveName}
          />
        </View>
      </Sheet>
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

/** Loading placeholder in the same shape as the real content. */
function ProfileSkeleton() {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <Screen>
      <SkeletonGroup label="Loading profile">
        <View style={styles.header}>
          <Skeleton width={theme.size.avatarMd} height={theme.size.avatarMd} shape="pill" />
          <View style={styles.headerText}>
            <Skeleton width="55%" />
            <Skeleton width="40%" />
          </View>
        </View>
        <Card padding="none">
          <SkeletonRow />
          <SkeletonRow />
        </Card>
        <Card padding="none">
          <SkeletonRow />
        </Card>
      </SkeletonGroup>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
  headerText: { flex: 1, minWidth: 0, gap: t.space['3xs'] },
  phoneLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.xs },
  verified: { flexDirection: 'row', alignItems: 'center', gap: t.space['3xs'] },
  section: { gap: t.space.sm },
  actions: { alignItems: 'flex-start', gap: t.space.sm },
  form: { gap: t.space.md },
}));
