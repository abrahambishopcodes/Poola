import { router, Tabs } from 'expo-router';

import { IconButton } from '@/components/ui';
import { TabBar } from '@/features/shell/tab-bar';
import { useTheme } from '@/theme';

export default function TabsLayout() {
  const theme = useTheme();

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        headerStyle: { backgroundColor: theme.colors.background },
        headerTintColor: theme.colors.text,
        headerTitleStyle: {
          fontFamily: theme.type.headline.fontFamily,
          fontSize: theme.type.headline.fontSize,
          letterSpacing: theme.type.headline.letterSpacing,
        },
        sceneStyle: { backgroundColor: theme.colors.background },
      }}
    >
      <Tabs.Screen name="expenses" options={{ title: 'Expenses' }} />
      <Tabs.Screen name="groups" options={{ title: 'Groups' }} />
      <Tabs.Screen name="ajo" options={{ title: 'Ajo' }} />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          headerRight: () => (
            <IconButton icon="settings" label="Settings" onPress={() => router.push('/settings')} />
          ),
        }}
      />
    </Tabs>
  );
}
