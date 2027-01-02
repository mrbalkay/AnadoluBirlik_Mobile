/**
 * Ortam ışığı: sağ üstteki logodan gelen altın ışık, karşısında soğuk mavi.
 * Cam kartlar bu ışığın üstünde durduğu için saydamlıkları görünür.
 *
 * react-native-svg ile çizilir; yerel modül istemez, OTA ile dağıtılır.
 * Bulunduğu kabı doldurur, ilk çocuk olarak verilir ve dokunmaları geçirir.
 */
import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { ambient } from '../theme';

/** Yumuşak sönüm: az durakla geçişte dikey bantlar görünüyordu */
const FALL = [[0, 1], [0.2, 0.84], [0.4, 0.54], [0.6, 0.27], [0.8, 0.08], [1, 0]] as const;

export function AmbientLight({ tone = 'screen' }: { tone?: keyof typeof ambient }) {
  // Aynı anda birden çok ekran açık kalır; gradyan adları çakışmasın
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          {ambient[tone].map((l, i) => (
            <RadialGradient key={i} id={`${id}${i}`} gradientUnits="userSpaceOnUse" cx={l.x} cy={l.y} rx={l.rx} ry={l.ry} fx={l.x} fy={l.y}>
              {FALL.map(([o, k]) => (
                <Stop key={o} offset={String(o)} stopColor={l.color} stopOpacity={l.opacity * k} />
              ))}
            </RadialGradient>
          ))}
        </Defs>
        {ambient[tone].map((_, i) => (
          <Rect key={i} x="0" y="0" width="100" height="100" fill={`url(#${id}${i})`} />
        ))}
      </Svg>
    </View>
  );
}
