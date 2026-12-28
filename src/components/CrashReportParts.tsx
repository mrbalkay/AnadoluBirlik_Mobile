/** Kaza tutanağı ekranının parçaları: açılır bölüm, darbe yeri, oluş şekli kutuları, kroki. */
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Path, Polyline, Text as SvgText } from 'react-native-svg';

import { colors } from '../theme';
import { CAUSES, SKETCH_RATIO, ZONES, ZONE_IDS, sketchEmpty, type CrashForm, type Point, type Side, type Sketch, type Zone } from '../utils/crashReport';
import { Icon, type IconName } from './Icon';
import { Button, T } from './ui';

/** Resmî formdaki renkler: A mavi, B sarı */
const SIDE: Record<Side, { bg: string; fg: string }> = { a: { bg: '#1F3D6E', fg: '#FFFFFF' }, b: { bg: '#F2C200', fg: '#111827' } };

export function SideTag({ side, size = 26 }: { side: Side; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: SIDE[side].bg, alignItems: 'center', justifyContent: 'center' }}>
      <T weight="extrabold" size={size * 0.52} color={SIDE[side].fg}>
        {side.toUpperCase()}
      </T>
    </View>
  );
}

export function Fold({ icon, side, title, summary, open, onToggle, children }: { icon?: IconName; side?: Side; title: string; summary: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ expanded: open }} onPress={onToggle} style={styles.head}>
        {side ? <SideTag side={side} size={32} /> : <View style={styles.chip}>{icon ? <Icon name={icon} size={18} color={colors.goldText} /> : null}</View>}
        <View style={{ flex: 1, gap: 2 }}>
          <T weight="extrabold" size={16}>
            {title}
          </T>
          {open ? null : (
            <T size={13} color={colors.muted} numberOfLines={1}>
              {summary}
            </T>
          )}
        </View>
        <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
          <Icon name="chevronRight" size={18} color={colors.muted} />
        </View>
      </Pressable>
      {open ? <View style={{ gap: 14, paddingBottom: 16 }}>{children}</View> : null}
    </View>
  );
}

/** Üstten görünen araçta darbe yeri seçimi */
export function ImpactPicker({ side, value, onChange }: { side: Side; value: Zone | null | undefined; onChange: (z: Zone | null) => void }) {
  const W = 132;
  const H = 172;
  const car = { x: 34, y: 26, w: 64, h: 120 };
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={`Araç ${side.toUpperCase()} darbe yeri`}>
      <View style={{ width: W, height: H }}>
        <Svg width={W} height={H} pointerEvents="none">
          <G x={car.x} y={car.y} stroke={colors.muted} strokeWidth={1.6} strokeLinejoin="round">
            <Path d="M13 0h38l10 10 3 14v77l-4 14-9 5H13l-9-5-4-14V24l3-14z" fill={colors.inputBg} />
            <Path d="M9 38h46l-5 14H14z" fill={colors.track} />
            <Path d="M14 89h36l5 12H9z" fill={colors.track} />
          </G>
        </Svg>
        <View pointerEvents="none" style={{ position: 'absolute', left: car.x, top: car.y + 56, width: car.w, alignItems: 'center' }}>
          <SideTag side={side} size={24} />
        </View>
        {ZONE_IDS.map((z) => {
          const { x, y, dx, dy, label } = ZONES[z];
          const on = value === z;
          return (
            <Pressable
              key={z}
              accessibilityRole="radio"
              accessibilityLabel={`Araç ${side.toUpperCase()}, ${label}`}
              accessibilityState={{ selected: on, checked: on }}
              hitSlop={7}
              onPress={() => onChange(on ? null : z)}
              style={[styles.zone, { left: car.x + x * car.w + dx * 13 - 13, top: car.y + y * car.h + dy * 13 - 13 }, on && { backgroundColor: colors.sos, borderColor: colors.sos }]}
            />
          );
        })}
      </View>
      <T weight="bold" size={13} color={value ? colors.text : colors.muted}>
        {value ? ZONES[value].label : 'Seçilmedi'}
      </T>
    </View>
  );
}

export function Causes({ value, sides, onToggle }: { value: CrashForm['causes']; sides: Side[]; onToggle: (side: Side, i: number) => void }) {
  return (
    <View>
      {CAUSES.map((c, i) => (
        <View key={c} style={[styles.cause, i > 0 && styles.line]}>
          <T size={14} style={{ flex: 1, lineHeight: 20 }}>
            {c}
          </T>
          {sides.map((s) => {
            const on = value[s].includes(i);
            return (
              <Pressable
                key={s}
                accessibilityRole="checkbox"
                accessibilityLabel={`Araç ${s.toUpperCase()}: ${c}`}
                accessibilityState={{ checked: on }}
                hitSlop={4}
                onPress={() => onToggle(s, i)}
                style={[styles.tick, on && { backgroundColor: SIDE[s].bg, borderColor: SIDE[s].bg }]}
              >
                <T weight="extrabold" size={14} color={on ? SIDE[s].fg : colors.muted}>
                  {s.toUpperCase()}
                </T>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** Kroki kâğıdı iki temada da beyazdır: PDF'te nasıl görünecekse öyle */
function Drawing({ value, width }: { value: Sketch; width: number }) {
  const height = width / SKETCH_RATIO;
  const grid = Array.from({ length: 11 }, (_, i) => ((i + 1) * width) / 12);
  return (
    <Svg width={width} height={height} pointerEvents="none">
      {grid.map((v) => (
        <G key={v} stroke="#D7DCE3" strokeWidth={0.8} strokeDasharray="3 4">
          <Line x1={v} y1={0} x2={v} y2={height} />
          {v < height ? <Line x1={0} y1={v} x2={width} y2={v} /> : null}
        </G>
      ))}
      {value.strokes.map((s, i) =>
        s.length === 1 ? (
          <Circle key={i} cx={s[0][0] * width} cy={s[0][1] * height} r={1.6} fill="#111827" />
        ) : (
          <Polyline key={i} points={s.map(([x, y]) => `${x * width},${y * height}`).join(' ')} fill="none" stroke="#111827" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
        ),
      )}
      {(['a', 'b'] as const).map((k) => {
        const m = value[k];
        const r = width * 0.032;
        return m ? (
          <G key={k}>
            <Circle cx={m[0] * width} cy={m[1] * height} r={r} fill={SIDE[k].bg} />
            <SvgText x={m[0] * width} y={m[1] * height + r * 0.42} fontSize={r * 1.2} fontWeight="bold" fill={SIDE[k].fg} textAnchor="middle">
              {k.toUpperCase()}
            </SvgText>
          </G>
        ) : null;
      })}
    </Svg>
  );
}

const clamp = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;

export function SketchField({ value, two, onChange }: { value: Sketch; two: boolean; onChange: (s: Sketch) => void }) {
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const [open, setOpen] = useState(false);
  const [pad, setPad] = useState(0);
  const [cur, setCur] = useState<Sketch>(value);
  const [tool, setTool] = useState<'pen' | Side>('pen');
  const empty = sketchEmpty(value);

  const at = (e: GestureResponderEvent): Point => [clamp(e.nativeEvent.locationX / pad), clamp((e.nativeEvent.locationY / pad) * SKETCH_RATIO)];
  const down = (e: GestureResponderEvent) => {
    const p = at(e);
    setCur((s) => (tool === 'pen' ? { ...s, strokes: [...s.strokes, [p]] } : { ...s, [tool]: p }));
  };
  const move = (e: GestureResponderEvent) => {
    const p = at(e);
    setCur((s) => {
      if (tool !== 'pen') return { ...s, [tool]: p };
      const last = s.strokes[s.strokes.length - 1] ?? [];
      const q = last[last.length - 1];
      // Birbirine çok yakın noktalar atlanır: kayıt ve PDF küçük kalır
      if (q && Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.006) return s;
      return { ...s, strokes: [...s.strokes.slice(0, -1), [...last, p]] };
    });
  };
  const start = () => {
    setCur(value);
    setTool('pen');
    setOpen(true);
  };
  const tools: { id: 'pen' | Side; label: string }[] = [{ id: 'pen', label: 'Kalem' }, { id: 'a', label: 'A aracı' }, ...(two ? [{ id: 'b' as const, label: 'B aracı' }] : [])];

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Pressable accessibilityRole="button" accessibilityLabel={empty ? 'Krokiyi çiz' : 'Krokiyi değiştir'} onPress={start} style={[styles.paper, { height: width / SKETCH_RATIO }]}>
        {width ? <Drawing value={value} width={width} /> : null}
        <View style={styles.paperTag}>
          <Icon name="pencil" size={15} color="#FFFFFF" />
          <T weight="bold" size={13} color="#FFFFFF">
            {empty ? 'Çizmek için dokunun' : 'Değiştir'}
          </T>
        </View>
      </Pressable>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <ScrollView scrollEnabled={false} style={{ flex: 1, backgroundColor: colors.ivory }} contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16, paddingHorizontal: 16, gap: 14 }}>
          <View style={{ gap: 4 }}>
            <T weight="extrabold" size={24} accessibilityRole="header">
              Kroki
            </T>
            <T size={14} color={colors.muted} style={{ lineHeight: 20 }}>
              Yolu ve şeritleri çizin, araçları yerleştirin, gidiş yönlerini okla gösterin.
            </T>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="radiogroup">
            {tools.map((t) => {
              const on = tool === t.id;
              return (
                <Pressable key={t.id} accessibilityRole="radio" accessibilityLabel={t.label} accessibilityState={{ selected: on }} onPress={() => setTool(t.id)} style={[styles.tool, on && { backgroundColor: colors.navy, borderColor: colors.navy }]}>
                  {t.id === 'pen' ? <Icon name="pencil" size={16} color={on ? '#FFFFFF' : colors.text} /> : <SideTag side={t.id} size={20} />}
                  <T weight="bold" size={14} color={on ? '#FFFFFF' : colors.text}>
                    {t.label}
                  </T>
                </Pressable>
              );
            })}
          </View>
          <View
            testID="kroki"
            accessibilityLabel="Çizim alanı"
            onLayout={(e) => setPad(e.nativeEvent.layout.width)}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={down}
            onResponderMove={move}
            style={[styles.paper, { height: pad / SKETCH_RATIO }]}
          >
            {pad ? <Drawing value={cur} width={pad} /> : null}
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="Geri al" variant="sand" height={46} style={{ flex: 1 }} disabled={!cur.strokes.length} onPress={() => setCur((s) => ({ ...s, strokes: s.strokes.slice(0, -1) }))} />
            <Button label="Temizle" icon="trash" variant="sand" height={46} style={{ flex: 1 }} disabled={sketchEmpty(cur)} onPress={() => setCur({ strokes: [], a: null, b: null })} />
          </View>
          <View style={{ flex: 1 }} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="Vazgeç" variant="sand" style={{ flex: 1 }} onPress={() => setOpen(false)} />
            <Button
              label="Krokiyi kaydet"
              style={{ flex: 2 }}
              onPress={() => {
                onChange(cur);
                setOpen(false);
              }}
            />
          </View>
        </ScrollView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 18, paddingHorizontal: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 12 },
  chip: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
  zone: { position: 'absolute', width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.track, backgroundColor: colors.card },
  cause: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52, paddingVertical: 8 },
  line: { borderTopWidth: 1, borderTopColor: colors.divider },
  tick: { width: 38, height: 38, borderRadius: 10, borderWidth: 1.5, borderColor: colors.track, alignItems: 'center', justifyContent: 'center' },
  paper: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  paperTag: { position: 'absolute', right: 10, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(11,31,58,0.88)', borderRadius: 10, paddingHorizontal: 11, paddingVertical: 7 },
  tool: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
});
