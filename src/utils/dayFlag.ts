/** Gün içinde bir kez gösterilecek kartlar için (ör. kutlama) — "bugün kapatıldı" işareti. */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/** Anket penceresi: günde bir kez */
export const SURVEY_FLAG = 'survey_dismissed';

const today = () => new Date().toISOString().slice(0, 10);

function read(key: string): string | null {
  try {
    return Platform.OS === 'web' ? (globalThis.localStorage?.getItem(key) ?? null) : SecureStore.getItem(key);
  } catch {
    return null;
  }
}

export const dismissedToday = (key: string) => read(key) === today();

export function dismissForToday(key: string) {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(key, today());
    else SecureStore.setItem(key, today());
  } catch {
    // işaret kaydedilemezse kart yeniden görünebilir; zararı yok
  }
}
