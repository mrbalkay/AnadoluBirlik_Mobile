/**
 * Görünüm tercihi (Sistem / Açık / Koyu) — tema modül yüklenirken okunduğu için
 * eşzamanlı depolama kullanılır (SecureStore.getItem / web'de localStorage).
 */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export type AppearancePref = 'system' | 'light' | 'dark';
const KEY = 'appearance_pref';

export function getAppearancePref(): AppearancePref {
  try {
    const v = Platform.OS === 'web' ? globalThis.localStorage?.getItem(KEY) : SecureStore.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

export function setAppearancePref(p: AppearancePref): void {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(KEY, p);
    else SecureStore.setItem(KEY, p);
  } catch {
    // tercih kaydedilemezse sistem teması kullanılır
  }
}
