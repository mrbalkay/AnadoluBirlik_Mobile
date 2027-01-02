/**
 * Push bildirimleri — CRM doğrudan Apple'a (APNs) ve Google'a (Firebase Cloud
 * Messaging) gönderir; Expo Push yok. Uygulama yalnız izin ister, cihazın
 * APNs / FCM token'ını ve ortamını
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
    case 'reminders':
      router.push('/reminders');
      break;
    case 'renewal':
      router.push('/renewals');
      break;
    case 'survey':
      router.push({ pathname: '/survey/[id]', params: { id: String(id ?? 0) } });
      break;
    case 'sharing':
      router.push('/sharing');
      break;
    case 'safety':
      router.push('/safe');
      break;
    case 'claim':
      if (id) router.push({ pathname: '/claims/[id]', params: { id: String(id) } });
      else router.push('/claims');
      break;
    default:
      router.push('/notifications');
  }
}

/**
 * Hedef alanları ({kind, screen, id}):
 *  - iOS (APNs): `aps`'in yanında, üst düzeyde → trigger.payload
 *  - Android (FCM, yalnız veri iletisi): data.body JSON metni → content.data;
 *    güvence için trigger.remoteMessage.data.body da çözülür.
 */
export function targetFromResponse(response: Notifications.NotificationResponse) {
  const req = response.notification.request;
  const trigger = req.trigger as { type?: string; payload?: Record<string, unknown>; remoteMessage?: { data?: Record<string, string> } } | null;
  let fcm: Record<string, unknown> = {};
  const raw = trigger?.remoteMessage?.data?.body;
  if (typeof raw === 'string') {
    try {
      fcm = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      fcm = {};
    }
  }
  const data = {
    ...fcm,
    ...((req.content.data ?? {}) as Record<string, unknown>),
    ...(trigger?.payload ?? {}),
  } as { screen?: TargetScreen; id?: number | string | null };
  return { screen: data.screen ?? null, id: data.id ? Number(data.id) : null };
}
