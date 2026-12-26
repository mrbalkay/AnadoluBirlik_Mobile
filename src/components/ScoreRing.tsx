/** Karne puanı halkası (0–100). */
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { colors } from '../theme';
import { T } from './ui';

export function ScoreRing({ score, size = 112 }: { score: number; size?: number }) {
  const r = (size - 14) / 2;
  const c = 2 * Math.PI * r;
  const color = score >= 80 ? colors.okText : score >= 50 ? colors.gold : colors.warnText;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessible accessibilityLabel={`Karne puanı ${score} / 100`}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.divider} strokeWidth={10} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={10} fill="none" strokeLinecap="round" strokeDasharray={`${(c * score) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </Svg>
      <T weight="extrabold" size={size * 0.28}>
        {score}
      </T>
      <T weight="semibold" size={11} color={colors.muted}>
        / 100
      </T>
    </View>
  );
}

