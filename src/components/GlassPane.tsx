/**
 * Yüzen cam zemin. iOS 26'da sistemin gerçek camı, diğer her yerde içeriği
 * okunur tutan yarı saydam katman. Modül derlemede yoksa da çökmez.
 */
import { requireOptionalNativeModule } from 'expo';
import type { ComponentType } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import type { GlassViewProps } from 'expo-glass-effect';

import { glass, scheme } from '../theme';

function loadNative(): ComponentType<GlassViewProps> | null {
  if (Platform.OS !== 'ios') return null;
  try {
    const m = requireOptionalNativeModule<{ isLiquidGlassAvailable?: boolean; isGlassEffectAPIAvailable?: boolean }>('ExpoGlassEffect');
    // İkincisi: bazı iOS 26 deneme sürümlerinde arayüz yok, kontrolsüz kullanım çökertiyor
    if (!m?.isLiquidGlassAvailable || !m.isGlassEffectAPIAvailable) return null;
    // Yalnız modül varken yüklenir; üstte import edilseydi eksik modülde açılış çökerdi
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('expo-glass-effect') as { GlassView: ComponentType<GlassViewProps> }).GlassView;
  } catch {
    return null;
  }
}

const Native = loadNative();

export function GlassPane({ radius }: { radius: number }) {
  const shape = [StyleSheet.absoluteFill, { borderRadius: radius }];
  return Native ? <Native style={shape} colorScheme={scheme} pointerEvents="none" /> : <View style={[shape, glass.bar]} pointerEvents="none" />;
}
