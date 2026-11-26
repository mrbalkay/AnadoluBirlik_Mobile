/**
 * Push bildirimleri (Expo Push). CRM bildirimi gönderir; uygulama yalnız
 * izin ister, token'ı CRM'e kaydeder ve dokunulan bildirimi ilgili ekrana
 * yönlendirir.
 */
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Platform } from 'react-native';

import { api, getMode } from '../api/client';
import type { TargetScreen } from '../api/types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

let registeredToken: string | null = null;

export async function registerForPush(): Promise<void> {
  try {
    if (!Device.isDevice || getMode() === 'demo') return;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Bildirimler',
        // eslint-disable-next-line import/namespace -- tür yeniden dışa aktarılıyor; tsc doğruluyor
        importance: Notifications.AndroidImportance.HIGH,
        lightColor: '#C8A15A',
      });
    }

    const current = await Notifications.getPermissionsAsync();
    let granted = current.granted;
    if (!granted && current.canAskAgain) {
      granted = (await Notifications.requestPermissionsAsync()).granted;
    }
    if (!granted) return;

    const projectId =
      (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ||
      Constants.easConfig?.projectId;
    if (!projectId) return;

    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    if (data && data !== registeredToken) {
      await api('POST', 'device/push-token', { push_token: data });
      registeredToken = data;
    }
  } catch {
    // Bildirim kaydı başarısız olsa da uygulama çalışmaya devam etmeli
  }
}

export async function unregisterPush(): Promise<void> {
  if (!registeredToken) return;
  try {
    await api('DELETE', 'device/push-token');
  } finally {
    registeredToken = null;
  }
}

/** Bildirim yükündeki hedefi ekrana çevirir */
export function openTarget(screen: TargetScreen | undefined, id?: number | null) {
  switch (screen) {
    case 'policy':
      if (id) router.push({ pathname: '/policy/[id]', params: { id: String(id) } });
      else router.push('/policies');
      break;
    case 'payments':
      router.push('/payments');
      break;
    case 'messages':
      router.push('/representative');
      break;
    case 'quote':
      router.push('/quote');
      break;
    default:
      router.push('/notifications');
  }
}

export function targetFromResponse(response: Notifications.NotificationResponse) {
  const data = (response.notification.request.content.data ?? {}) as { screen?: TargetScreen; id?: number | string };
  return { screen: data.screen ?? null, id: data.id ? Number(data.id) : null };
}
