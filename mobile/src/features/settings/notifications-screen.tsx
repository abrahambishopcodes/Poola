import * as Haptics from 'expo-haptics';
import { View } from 'react-native';

import { Card, Icon, ListRow, Screen, Text, Toggle } from '@/components/ui';
import {
  setNotificationGroupEnabled,
  useProfile,
  type NotificationType,
} from '@/features/profile/profile-store';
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
  const profile = useProfile();

  return (
    <Screen>
      <View style={styles.content}>
        {/* TODO(phase 2): show system permission status; permission is requested when joining the first ajo */}
        <Text variant="bodySm" color="textSoft">
          Choose what Poola can notify you about.
        </Text>

        <Card padding="none" divided dividerInset="text">
          {NOTIFICATION_GROUPS.map((group) => {
            const enabled = !group.types.some((type) => profile.mutedTypes.includes(type));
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
                  setNotificationGroupEnabled(group.types, !enabled);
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
