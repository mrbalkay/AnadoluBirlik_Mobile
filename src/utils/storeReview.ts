/**
 * Mağaza puanlama penceresi — yalnız yerel modül varsa (yeni mağaza sürümü).
 * OTA ile güncellenen eski sürümlerde modül yoktur; sessizce atlanır.
 */
export async function askStoreReview(): Promise<void> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const SR = require('expo-store-review') as typeof import('expo-store-review');
    if (await SR.hasAction()) await SR.requestReview();
  } catch {
    // modül yok ya da cihaz desteklemiyor
  }
}
