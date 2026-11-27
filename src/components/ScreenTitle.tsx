/** Açık zeminli sekme ekranlarının başlığı (Poliçelerim, Ödemelerim, Teklif Al). */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../theme';
import { useStatusBar } from '../utils/useStatusBar';
import { T } from './ui';

export function ScreenTitle({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  const insets = useSafeAreaInsets();
  useStatusBar('dark');
  return (
    <View style={{ paddingTop: insets.top + 16, paddingHorizontal: 20, paddingBottom: 12, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
      <View style={{ gap: 4, flex: 1 }}>
        {sub ? (
          <T weight="semibold" size={13} color={colors.muted}>
            {sub}
          </T>
        ) : null}
        <T weight="extrabold" size={28} accessibilityRole="header" style={{ letterSpacing: -0.5 }}>
          {title}
        </T>
      </View>
      {right}
    </View>
  );
}
