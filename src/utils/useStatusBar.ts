/**
 * Ekrana odaklanınca durum çubuğu (saat, pil) rengini ayarlar.
 * Açık zeminli ekranlarda 'dark', lacivert başlıklı ekranlarda 'light'.
 * Sekmeler aynı anda bağlı kaldığı için bileşen yerine odak olayı kullanılır.
 */
import { useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback } from 'react';

import { isDark } from '../theme';

export function useStatusBar(style: 'light' | 'dark') {
  useFocusEffect(
    useCallback(() => {
      // Koyu temada zemin her yerde koyu: saat ve pil hep açık renk
      setStatusBarStyle(isDark ? 'light' : style, true);
    }, [style]),
  );
}
