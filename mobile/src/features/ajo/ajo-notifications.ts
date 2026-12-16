import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from '@/lib/api';

export async function registerAjoPush() {
  if (!Device.isDevice || Platform.OS === 'web') return;
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('ajo', { name: 'Ajo updates', importance: AndroidImportance.DEFAULT });
  const permission = await Notifications.getPermissionsAsync();
  const status = permission.status === 'granted' ? permission : await Notifications.requestPermissionsAsync();
  if (status.status !== 'granted') return;
  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) return;
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  await api('/v1/users/me/push-devices', { method: 'PUT', body: { token, platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID' } });
}
