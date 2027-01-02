/** Web önizlemesinde push yok; kanca boş döner. */
import type { NotificationResponse } from 'expo-notifications';

export const useLastResponse = (): NotificationResponse | null | undefined => undefined;
export const clearLastResponse = async () => {};
