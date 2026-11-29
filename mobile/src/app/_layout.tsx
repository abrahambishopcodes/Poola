import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { DialogProvider, SnackbarProvider } from '@/components/ui';
import { applySchemePreference, DEFAULT_SCHEME_PREFERENCE, fontAssets, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();
// Light by default, whatever the phone is set to. Applied before first render.
applySchemePreference(DEFAULT_SCHEME_PREFERENCE);

export default function RootLayout() {
  const theme = useTheme();
  const [loaded, error] = useFonts(fontAssets);

  useEffect(() => {
    if (loaded || error) SplashScreen.hide();
  }, [loaded, error]);

  // Render nothing until fonts land so type never flashes in the system face.
  // On error, continue with system fonts rather than block the app.
  if (!loaded && !error) return null;

  const base = theme.scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: theme.colors.text,
      background: theme.colors.background,
      card: theme.colors.background,
      text: theme.colors.text,
      border: theme.colors.line,
      notification: theme.colors.due,
    },
  };

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      <SnackbarProvider>
        <DialogProvider>
          <Stack
            screenOptions={{
              headerShadowVisible: false,
              headerStyle: { backgroundColor: theme.colors.background },
              headerTintColor: theme.colors.text,
              headerTitleStyle: { fontFamily: theme.type.title.fontFamily, fontSize: theme.type.title.fontSize },
              headerLargeTitleStyle: { fontFamily: theme.fontFamily.display },
              headerBackButtonDisplayMode: 'minimal',
              contentStyle: { backgroundColor: theme.colors.background },
            }}
          >
            <Stack.Screen name="auth/phone" options={{ title: '' }} />
            <Stack.Screen name="auth/verify" options={{ title: '' }} />
            <Stack.Screen name="auth/name" options={{ title: '' }} />
            <Stack.Screen name="auth/bank" options={{ title: '' }} />
            <Stack.Screen name="auth/bank-picker" options={{ title: 'Choose your bank' }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false, gestureEnabled: false }} />
            <Stack.Screen name="add-expense" options={{ title: 'Add expense', presentation: 'modal' }} />
            <Stack.Screen name="person/[id]" options={{ title: 'Shared expenses' }} />
            <Stack.Screen name="settings/index" options={{ title: 'Settings' }} />
            <Stack.Screen name="settings/notifications" options={{ title: 'Notifications' }} />
            <Stack.Screen name="settings/devices" options={{ title: 'Devices' }} />
          </Stack>
        </DialogProvider>
      </SnackbarProvider>
    </ThemeProvider>
  );
}
