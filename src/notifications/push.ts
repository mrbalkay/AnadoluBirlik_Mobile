/**
 * Push bildirimleri — CRM doğrudan Apple'a (APNs) gönderir; Expo Push yok.
 * Uygulama yalnız izin ister, cihazın APNs token'ını ve ortamını
 * (production/development) CRM'e kaydeder ve dokunulan bildirimi ilgili
 * ekrana yönlendirir. Aynı bildirim CRM'de uygulama içi listeye ve müşteri
 * portalına da yazılır.
 */
import * as Application from 'expo-application';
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

    const { type, data } = await Notifications.getDevicePushTokenAsync();
    if (typeof data !== 'string' || !data) return;

    // TestFlight / App Store derlemeleri 'production', geliştirme derlemeleri 'development'
    let environment: 'production' | 'development' = 'production';
    if (Platform.OS === 'ios') {
      const env = await Application.getIosPushNotificationServiceEnvironmentAsync().catch(() => null);
      if (env === 'development') environment = 'development';
    }
    const provider = type === 'ios' ? 'apns' : 'fcm';

    if (data !== registeredToken) {
      await api('POST', 'device/push-token', { push_token: data, provider, environment });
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

/**
 * APNs yükünde hedef alanları `aps`'in yanında, üst düzeydedir
 * ({aps, kind, screen, id}). iOS'ta tam yük trigger.payload'dadır;
 * güvence için content.data da okunur.
 */
export function targetFromResponse(response: Notifications.NotificationResponse) {
  const req = response.notification.request;
  const trigger = req.trigger as { type?: string; payload?: Record<string, unknown> } | null;
  const data = {
    ...((req.content.data ?? {}) as Record<string, unknown>),
    ...(trigger?.payload ?? {}),
  } as { screen?: TargetScreen; id?: number | string | null };
  return { screen: data.screen ?? null, id: data.id ? Number(data.id) : null };
}
