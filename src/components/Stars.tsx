/** 1–5 yıldız seçimi (anket). Seçilen yıldızın altındakiler de dolar. */
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors } from '../theme';

const STAR = 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z';

export function Stars({ value, onChange, label, size = 40, gap = 10 }: { value: number; onChange: (n: number) => void; label: string; size?: number; gap?: number }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', gap }}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = n <= value;
        return (
          <Pressable key={n} accessibilityRole="radio" accessibilityLabel={`${label}: ${n} yıldız`} accessibilityState={{ checked: value === n }} onPress={() => onChange(n)} hitSlop={gap / 2} style={({ pressed }) => pressed && { opacity: 0.6 }}>
            <Svg width={size} height={size} viewBox="0 0 24 24">
              <Path d={STAR} fill={on ? colors.gold : 'none'} stroke={on ? colors.gold : colors.placeholder} strokeWidth={1.6} strokeLinejoin="round" />
            </Svg>
          </Pressable>
        );
      })}
    </View>
  );
}
