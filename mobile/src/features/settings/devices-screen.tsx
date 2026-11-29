import { Button, Card, Icon, ListRow, Screen, Text, useConfirm, useSnackbar } from '@/components/ui';
import {
  revokeOtherSessions,
  revokeSession,
  useProfile,
  type SessionInfo,
} from '@/features/profile/profile-store';
import { formatLastActive } from '@/lib/dates';

const PLATFORM_LABELS: Record<SessionInfo['platform'], string> = {
  ANDROID: 'Android',
  IOS: 'iOS',
  WEB: 'Web',
};

/** Every device signed in to this account, with a way to log each one out. */
export function DevicesScreen() {
  const profile = useProfile();
  const confirm = useConfirm();
  const snackbar = useSnackbar();

  const logOutDevice = async (session: SessionInfo) => {
    const ok = await confirm({
      title: 'Log out this device?',
      message: `${session.deviceName} will need to sign in again.`,
      confirmLabel: 'Log out',
    });
    if (!ok) return;
    revokeSession(session.id);
    snackbar.show({ message: 'Device logged out' });
  };

  const logOutOtherDevices = async () => {
    const ok = await confirm({
      title: 'Log out of all other devices?',
      message: 'Every other device will need to sign in again.',
      confirmLabel: 'Log out',
    });
    if (!ok) return;
    revokeOtherSessions();
    snackbar.show({ message: 'Other devices logged out' });
  };

  return (
    <Screen>
      <Card padding="none" divided dividerInset="text">
        {profile.sessions.map((session) => (
          <ListRow
            key={session.id}
            title={session.deviceName}
            subtitle={`${PLATFORM_LABELS[session.platform]} · Last active ${formatLastActive(session.lastUsedAt)}`}
            leading={<Icon name="phone" color="textSoft" />}
            accessible={session.current}
            trailing={
              session.current ? (
                <Text variant="caption" color="textMute">
                  This device
                </Text>
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  label="Log out"
                  accessibilityLabel={`Log out ${session.deviceName}`}
                  onPress={() => logOutDevice(session)}
                />
              )
            }
          />
        ))}
      </Card>

      {profile.sessions.length > 1 ? (
        <Button
          variant="outline"
          block
          label="Log out of all other devices"
          onPress={logOutOtherDevices}
        />
      ) : null}
    </Screen>
  );
}
