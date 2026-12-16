import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Card, Icon, ListRow, Screen, Text, Toggle } from '@/components/ui';
import { type NotificationType } from '@/features/profile/profile-store';
import { api } from '@/lib/api';
import { makeStyles } from '@/theme';

type NotificationGroup = {
  title: string;
  subtitle: string;
  types: NotificationType[];
};

const NOTIFICATION_GROUPS: readonly NotificationGroup[] = [
  {
    title: 'Ajo invites and numbers',
    subtitle: "When you're invited, or a number is needed or given",
    types: ['AJO_INVITATION', 'AJO_NUMBER_NEEDED', 'AJO_NUMBER_GIVEN'],
  },
  {
    title: 'Ajo changes and new cycles',
    subtitle: 'When the organizer changes something or a cycle opens',
    types: ['AJO_CHANGED', 'AJO_CYCLE_OPEN'],
  },
  {
    title: 'Due dates',
    subtitle: 'A heads-up before and after a payment is due',
    types: ['AJO_DUE_SOON', 'AJO_LATE'],
  },
  {
    title: 'Payments and payouts',
    subtitle: 'When a payment or payout is claimed, sent or confirmed',
    types: ['AJO_PAYMENT_CLAIMED', 'AJO_PAYMENT_DECIDED', 'AJO_PAYOUT_SENT', 'AJO_PAYOUT_DECIDED'],
  },
];

/** What Poola can notify you about. The whole row is the switch. */
export function NotificationsScreen() {
  const styles = useStyles();
  const [mutedTypes, setMutedTypes] = useState<NotificationType[]>([]);
  const [error, setError] = useState('');
  useEffect(() => { api<{ mutedTypes: NotificationType[] }>('/v1/users/me/notification-settings').then((result) => setMutedTypes(result.mutedTypes)).catch((cause: Error) => setError(cause.message)); }, []);
  const update = async (types: NotificationType[], enabled: boolean) => {
    const next = enabled ? mutedTypes.filter((type) => !types.includes(type)) : [...new Set([...mutedTypes, ...types])];
    try { const result = await api<{ mutedTypes: NotificationType[] }>('/v1/users/me/notification-settings', { method: 'PATCH', body: { mutedTypes: next } }); setMutedTypes(result.mutedTypes); setError(''); }
    catch (cause) { setError((cause as Error).message); }
  };

  return (
    <Screen>
      <View style={styles.content}>
        {/* TODO(phase 2): show system permission status; permission is requested when joining the first ajo */}
        <Text variant="bodySm" color="textSoft">
          Choose what Poola can notify you about.
        </Text>
        {error ? <Text variant="bodySm" color="textSoft">{error}</Text> : null}

        <Card padding="none" divided dividerInset="text">
          {NOTIFICATION_GROUPS.map((group) => {
            const enabled = !group.types.some((type) => mutedTypes.includes(type));
            return (
              <ListRow
                key={group.title}
                title={group.title}
                subtitle={group.subtitle}
                accessibilityRole="switch"
                accessibilityLabel={group.title}
                accessibilityHint={group.subtitle}
                accessibilityState={{ checked: enabled }}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  void update(group.types, !enabled);
                }}
                trailing={
                  <Toggle
                    value={enabled}
                    onValueChange={() => {}}
                    label={group.title}
                    interactive={false}
                  />
                }
              />
            );
          })}
        </Card>

        {/* TODO: confirm with Abraham */}
        <Card padding="none" divided dividerInset="text">
          <ListRow
            title="Account security alerts"
            subtitle="Always on, so you know if something changes on your account."
            trailing={<Icon name="lock" color="textMute" />}
          />
        </Card>
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.space.md },
}));
