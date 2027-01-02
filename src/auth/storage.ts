/**
 * Güvenli depolama: iOS/Android'de Anahtar Zinciri / Keystore (expo-secure-store).
 * Web'de secure-store yok; yalnız geliştirme önizlemesi için localStorage'a düşer.
 */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const web = Platform.OS === 'web';

export const storage = {
  get: (k: string): Promise<string | null> =>
    web ? Promise.resolve(globalThis.localStorage?.getItem(k) ?? null) : SecureStore.getItemAsync(k),
  set: (k: string, v: string): Promise<void> =>
    web ? Promise.resolve(globalThis.localStorage?.setItem(k, v)) : SecureStore.setItemAsync(k, v),
  remove: (k: string): Promise<void> =>
    web ? Promise.resolve(globalThis.localStorage?.removeItem(k)) : SecureStore.deleteItemAsync(k),
};
