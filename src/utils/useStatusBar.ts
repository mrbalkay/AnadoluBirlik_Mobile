/**
 * Ekrana odaklanınca durum çubuğu (saat, pil) rengini ayarlar.
 * Açık zeminli ekranlarda 'dark', lacivert başlıklı ekranlarda 'light'.
 * Sekmeler aynı anda bağlı kaldığı için bileşen yerine odak olayı kullanılır.
 */
import { useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback } from 'react';

export function useStatusBar(style: 'light' | 'dark') {
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle(style, true);
    }, [style]),
  );
}
