/** Uygulamayı açan (ya da açıkken dokunulan) son bildirim — iOS/Android. */
import * as Notifications from 'expo-notifications';

export const useLastResponse = Notifications.useLastNotificationResponse;
export const clearLastResponse = () => Notifications.clearLastNotificationResponseAsync();
