/**
 * Teminatlar: her satırda poliçedeki ad, tek cümlelik açıklama ve limit; dokununca açıklama
 * penceresi, pencerede alt başlıklar. Metinler CRM'den gelir (`coverage_guide`, 2026-12-31);
 * eski CRM'de yoktur, o zaman satırlar eskisi gibi düz listelenir.
 *
 * Pencerede "Sizin poliçenizde" (altın zemin) ile genel bilgi ayrı durur: genel bilgi söz
 * sayılmasın, müşteri kendi limitini genel metinle karıştırmasın.
 */
import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Coverage, CoverageGuide } from '../api/types';
import { colors, glass } from '../theme';
import { coverageSections, rowsOf } from '../utils/coverages';
import { Icon } from './Icon';
import { Button, Card, Row, T } from './ui';
import { AmbientLight } from './AmbientLight';

type Step = { topic: string | null; rows: Coverage[] };

/** Ad + tek cümle + limit + ok; hem listede hem penceredeki alt başlıklarda */
function Item({ title, text, value, last, onPress }: { title: string; text?: string; value?: string; last: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityHint="Açıklamasını açar" onPress={onPress} style={({ pressed }) => [styles.item, !last && styles.divider, pressed && { backgroundColor: colors.divider }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="bold" size={14}>
          {title}
        </T>
        {text ? (
          <T size={12.5} color={colors.muted} style={{ lineHeight: 18 }}>
            {text}
          </T>
        ) : null}
      </View>
      {value ? (
        <T weight="extrabold" size={13.5} style={styles.value}>
          {value}
        </T>
      ) : null}
      <Icon name="chevronRight" size={16} color={colors.muted} />
    </Pressable>
  );
}

function Part({ title, children, style }: { title: string; children: ReactNode; style?: object }) {
  return (
    <View style={[{ gap: 6 }, style]}>
      <T weight="extrabold" size={14.5} accessibilityRole="header">
        {title}
      </T>
      {children}
    </View>
  );
}

const Body = ({ children }: { children: string }) => (
  <T size={14.5} style={{ lineHeight: 22 }}>
    {children}
  </T>
);

function Bullets({ title, items, mark }: { title: string; items: string[]; mark: 'in' | 'out' | 'tip' }) {
  if (!items.length) return null;
  return (
    <Part title={title}>
      {items.map((x) => (
        <View key={x} style={{ flexDirection: 'row', gap: 10 }}>
          <View style={styles.mark}>{mark === 'in' ? <Icon name="check" size={16} color={colors.okText} strokeWidth={2.4} /> : <View style={mark === 'out' ? styles.dash : styles.dot} />}</View>
          <T size={14} style={{ flex: 1, lineHeight: 21 }}>
            {x}
          </T>
        </View>
      ))}
    </Part>
  );
}

function Explain({ step, guide, all, onOpen }: { step: Step; guide: CoverageGuide; all: Coverage[]; onOpen: (s: Step) => void }) {
  const t = step.topic ? guide.topics[step.topic] : undefined;
  const kids = (t?.children ?? []).filter((k) => guide.topics[k]);
  return (
    <>
      <View style={styles.mine}>
        <T weight="extrabold" size={13} color={colors.goldText}>
          Sizin poliçenizde
        </T>
        {step.rows.map((r, i) => (
          <View key={i} style={{ gap: 2 }}>
            <View style={styles.mineRow}>
              <T weight="semibold" size={14} style={{ flexShrink: 1 }}>
                {r.name}
              </T>
              {r.value ? (
                <T weight="extrabold" size={16} style={{ flexShrink: 1 }}>
                  {r.value}
                </T>
              ) : null}
            </View>
            {r.note ? (
              <T size={13} color={colors.muted} style={{ lineHeight: 19 }}>
                {r.note}
              </T>
            ) : null}
          </View>
        ))}
        {step.rows.length ? null : (
          <T size={14} style={{ lineHeight: 21 }}>
            Bu başlık poliçenizde ayrı bir satır olarak yazmıyor. Kapsamda olup olmadığını temsilcinize sorun.
          </T>
        )}
      </View>
      <Part title="Nedir?">
        <Body>{t?.what ?? 'Bu başlığın hazır bir açıklaması yok. Ne anlama geldiğini temsilcinize sorabilirsiniz.'}</Body>
      </Part>
      {t?.example ? (
        <Part title="Örnek" style={styles.example}>
          <Body>{t.example}</Body>
        </Part>
      ) : null}
      {kids.length ? (
        <Part title="Alt başlıklar">
          <Card padded={false} style={{ overflow: 'hidden' }}>
            {kids.map((k, i) => {
              const rows = rowsOf(all, k);
              return <Item key={k} title={guide.topics[k].title} text={guide.topics[k].short} value={rows.length === 1 ? rows[0].value : undefined} last={i === kids.length - 1} onPress={() => onOpen({ topic: k, rows })} />;
            })}
          </Card>
        </Part>
      ) : null}
      <Bullets title="Genelde girenler" items={t?.covers ?? []} mark="in" />
      <Bullets title="Genelde girmeyenler" items={t?.excludes ?? []} mark="out" />
      <Bullets title="Kullanırken" items={t?.tips ?? []} mark="tip" />
      <T size={12.5} color={colors.muted} style={{ lineHeight: 18 }}>
        {guide.note}
      </T>
    </>
  );
}

/** `policyId` verilirse pencerede "Temsilcime sor" çıkar (paylaşılan poliçede verilmez: soru poliçe sahibinin) */
export function Coverages({ coverages, guide, policyId }: { coverages: Coverage[]; guide?: CoverageGuide | null; policyId?: number }) {
  const insets = useSafeAreaInsets();
  const sections = coverageSections(coverages, guide);
  const [openKey, setOpenKey] = useState<string | null>(sections?.[0]?.key ?? null);
  const [open, setOpen] = useState(false);
  const [steps, setSteps] = useState<Step[]>([]);

  if (!guide) {
    return (
      <Card padded={false} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
        {coverages.map((c, i) => (
          <Row key={i} label={c.name} value={c.value} last={i === coverages.length - 1} />
        ))}
      </Card>
    );
  }

  const start = (r: Coverage) => {
    setSteps([{ topic: r.topic ?? null, rows: [r] }]);
    setOpen(true);
  };
  const back = () => setSteps((s) => s.slice(0, -1));
  const current = steps[steps.length - 1];
  const title = current ? ((current.topic && guide.topics[current.topic]?.title) || current.rows[0]?.name) : '';
  const list = (rows: Coverage[]) =>
    rows.map((r, i) => <Item key={i} title={r.name} text={r.topic ? guide.topics[r.topic]?.short : undefined} value={r.value} last={i === rows.length - 1} onPress={() => start(r)} />);

  return (
    <>
      <T size={13} color={colors.muted} style={{ lineHeight: 19, paddingHorizontal: 4 }}>
        {[guide.intro, 'Ne anlama geldiğini görmek için bir başlığa dokunun.'].filter(Boolean).join(' ')}
      </T>
      <Card padded={false} style={{ overflow: 'hidden' }}>
        {sections
          ? sections.map((s, i) => {
              const on = openKey === s.key;
              return (
                <View key={s.key} style={i > 0 && styles.sectionTop}>
                  <Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => setOpenKey(on ? null : s.key)} style={[styles.item, on && { backgroundColor: colors.tintGold }]}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <T weight="extrabold" size={15}>
                        {s.title}
                      </T>
                      {s.text ? (
                        <T size={12.5} color={colors.muted} style={{ lineHeight: 18 }}>
                          {s.text}
                        </T>
                      ) : null}
                    </View>
                    <T weight="extrabold" size={13} color={colors.goldText} accessibilityLabel={`${s.rows.length} başlık`}>
                      {s.rows.length}
                    </T>
                    <View style={{ transform: [{ rotate: on ? '-90deg' : '90deg' }] }}>
                      <Icon name="chevronRight" size={18} color={colors.goldText} />
                    </View>
                  </Pressable>
                  {on ? list(s.rows) : null}
                </View>
              );
            })
          : list(coverages)}
      </Card>

      <Modal
        visible={open}
        animationType="slide"
        presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
        // Android geri tuşu alt başlıktan bir üste döner; iOS'ta bu çağrı aşağı çekip kapatmadır
        onRequestClose={() => (Platform.OS !== 'ios' && steps.length > 1 ? back() : setOpen(false))}
      >
        <View style={{ flex: 1, backgroundColor: colors.ivory, paddingTop: Platform.OS === 'ios' ? 12 : insets.top + 8 }}>
        <AmbientLight />
          <View style={styles.head}>
            {steps.length > 1 ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={back} style={styles.round}>
                <Icon name="chevronLeft" size={20} />
              </Pressable>
            ) : null}
            <T weight="extrabold" size={20} accessibilityRole="header" style={{ flex: 1 }}>
              {title}
            </T>
            <Pressable accessibilityRole="button" accessibilityLabel="Kapat" onPress={() => setOpen(false)} style={styles.round}>
              <T weight="bold" size={20}>
                ×
              </T>
            </Pressable>
          </View>
          {/* Üst başlıklar açık kalır (gizli): geri dönünce kaldığı yerden sürer */}
          {steps.map((s, i) => (
            <ScrollView key={i} style={{ flex: 1, display: i === steps.length - 1 ? 'flex' : 'none' }} contentContainerStyle={[styles.body, policyId === undefined && { paddingBottom: insets.bottom + 24 }]}>
              <Explain step={s} guide={guide} all={coverages} onOpen={(n) => setSteps((x) => [...x, n])} />
            </ScrollView>
          ))}
          {policyId !== undefined && current ? (
            <View style={[styles.foot, { paddingBottom: insets.bottom + 12 }]}>
              <Button
                label="Temsilcime sor"
                icon="headset"
                iconColor={colors.gold}
                height={52}
                onPress={() => {
                  setOpen(false);
                  router.push({ pathname: '/ask', params: { policy: String(policyId), text: `“${current.rows[0]?.name ?? title}” teminatı hakkında: ` } });
                }}
              />
            </View>
          ) : null}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 16, paddingVertical: 11 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  sectionTop: { borderTopWidth: 1, borderTopColor: colors.sandBorder },
  value: { maxWidth: '40%', textAlign: 'right' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 12 },
  round: { width: 44, height: 44, borderRadius: 22, ...glass.round, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 20, gap: 20 },
  mine: { backgroundColor: colors.tintGold, borderRadius: 18, padding: 16, gap: 8 },
  mineRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12 },
  example: { borderLeftWidth: 3, borderLeftColor: colors.gold, paddingLeft: 14 },
  mark: { width: 18, height: 21, alignItems: 'center', justifyContent: 'center' },
  dash: { width: 11, height: 2.5, borderRadius: 2, backgroundColor: colors.warnBar },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.gold },
  foot: { paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.sandBorder, backgroundColor: colors.ivory },
});
