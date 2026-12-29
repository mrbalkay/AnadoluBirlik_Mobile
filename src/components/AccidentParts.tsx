/** Kaza asistanının parçaları: Evet / Hayır sorusu, yapılacaklar, not kutusu, yazı alanı, şirket hattı kartı. */
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { colors, fonts } from '../theme';
import type { InsurerLine } from '../utils/insurerLines';
import { prettyPhone } from '../utils/safe';
import { Icon, type IconName } from './Icon';
import { Button, T } from './ui';

export function Field({ label, multiline, ...rest }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <T weight="bold" size={13} color={colors.muted}>
        {label}
      </T>
      <TextInput accessibilityLabel={label} placeholderTextColor={colors.placeholder} multiline={multiline} style={[styles.input, multiline && { height: 96, paddingTop: 12, textAlignVertical: 'top' }]} {...rest} />
    </View>
  );
}

/** İki büyük düğmeli soru. `alarm`: "Evet" acil durum rengini alır. */
export function YesNo({ question, hint, value, onChange, alarm }: { question: string; hint?: string; value: boolean | null; onChange: (v: boolean) => void; alarm?: boolean }) {
  return (
    <View style={styles.card} accessibilityRole="radiogroup" accessibilityLabel={question}>
      <View style={{ gap: 4 }}>
        <T weight="extrabold" size={17} style={{ lineHeight: 23 }}>
          {question}
        </T>
        {hint ? (
          <T size={13} color={colors.muted} style={{ lineHeight: 19 }}>
            {hint}
          </T>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[true, false].map((v) => {
          const on = value === v;
          const fill = v && alarm ? colors.sos : colors.navy;
          return (
            <Pressable
              key={String(v)}
              accessibilityRole="radio"
              accessibilityLabel={`${question} ${v ? 'Evet' : 'Hayır'}`}
              accessibilityState={{ selected: on, checked: on }}
              onPress={() => onChange(v)}
              style={({ pressed }) => [styles.answer, on && { backgroundColor: fill, borderColor: fill }, pressed && { opacity: 0.85 }]}
            >
              {on ? <Icon name="check" size={18} color="#FFFFFF" strokeWidth={2.6} /> : null}
              <T weight="extrabold" size={16} color={on ? '#FFFFFF' : colors.text}>
                {v ? 'Evet' : 'Hayır'}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export type Todo = { id: string; text: string };

/** Yaptıkça işaretlenen maddeler; işaretler taslakta durur */
export function Todos({ items, done, onToggle }: { items: Todo[]; done: string[]; onToggle: (id: string) => void }) {
  return (
    <View style={[styles.card, { gap: 0, paddingVertical: 4 }]}>
      {items.map((t, i) => {
        const on = done.includes(t.id);
        return (
          <Pressable key={t.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={t.text} onPress={() => onToggle(t.id)} style={[styles.todo, i > 0 && styles.line]}>
            <View style={[styles.box, on && { backgroundColor: colors.okText, borderColor: colors.okText }]}>{on ? <Icon name="check" size={15} color={colors.card} strokeWidth={3} /> : null}</View>
            <T weight={on ? 'medium' : 'semibold'} size={15} color={on ? colors.muted : colors.text} style={{ flex: 1, lineHeight: 21 }}>
              {t.text}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

const NOTES = {
  info: { bg: colors.infoBg, fg: colors.blue },
  warn: { bg: colors.warnBg, fg: colors.warnText },
  ok: { bg: colors.okBg, fg: colors.okText },
};

export function Note({ icon, title, text, tone = 'info', children }: { icon: IconName; title?: string; text: string; tone?: keyof typeof NOTES; children?: ReactNode }) {
  const c = NOTES[tone];
  return (
    <View style={[styles.card, { backgroundColor: c.bg }]}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Icon name={icon} size={22} color={c.fg} />
        <View style={{ flex: 1, gap: 3 }}>
          {title ? (
            <T weight="extrabold" size={15}>
              {title}
            </T>
          ) : null}
          <T size={14} style={{ lineHeight: 21 }}>
            {text}
          </T>
        </View>
      </View>
      {children}
    </View>
  );
}

/** 112: ekranın en belirgin düğmesi */
export function Emergency({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="112'yi hemen ara" onPress={onPress} style={({ pressed }) => [styles.sos, pressed && { opacity: 0.88 }]}>
      <View style={styles.sosIcon}>
        <Icon name="phone" size={24} color="#FFFFFF" />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="extrabold" size={19} color="#FFFFFF">
          {"Hemen 112'yi arayın"}
        </T>
        <T weight="semibold" size={13} color="#FFE3E0" style={{ lineHeight: 18 }}>
          Yaralı sizin aracınızda da karşı araçta da olabilir.
        </T>
      </View>
    </Pressable>
  );
}

/** Sigorta şirketinin hattı: tek dokunuşla arama */
export function InsurerCard({ line, action, calledAt, onCall }: { line: InsurerLine; action: string; calledAt?: string; onCall: () => void }) {
  return (
    <View style={styles.insurer}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
        <View style={{ flex: 1, gap: 3 }}>
          <T weight="bold" size={13} color={colors.gold}>
            {[line.type, line.plate].filter(Boolean).join(', ')}
          </T>
          <T weight="extrabold" size={19} color="#FFFFFF" style={{ lineHeight: 25 }}>
            {line.company}
          </T>
          {line.policy_number.split('\n').map((n) => (
            <T key={n} size={13} color={colors.onNavyMuted}>
              {`Poliçe no ${n}`}
            </T>
          ))}
        </View>
        {calledAt ? (
          <View style={styles.called}>
            <Icon name="check" size={13} color="#FFFFFF" strokeWidth={3} />
            <T weight="bold" size={12} color="#FFFFFF">
              {`${calledAt} arandı`}
            </T>
          </View>
        ) : null}
      </View>
      {line.phone ? (
        <Button label={`${action}: ${prettyPhone(line.phone)}`} icon="phone" variant="gold" height={52} onPress={onCall} />
      ) : (
        <T size={13} color={colors.onNavyMuted} style={{ lineHeight: 19 }}>
          Şirketin hattı şu an gösterilemiyor. Poliçenizin üzerindeki numarayı arayın.
        </T>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, gap: 14 },
  answer: { flex: 1, height: 54, borderRadius: 14, borderWidth: 1.5, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  todo: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 10 },
  line: { borderTopWidth: 1, borderTopColor: colors.divider },
  box: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: colors.track, alignItems: 'center', justifyContent: 'center' },
  sos: { backgroundColor: colors.sos, borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  sosIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  insurer: { backgroundColor: '#0B1F3A', borderWidth: 1, borderColor: '#2A4468', borderRadius: 18, padding: 16, gap: 14 },
  called: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#1F7A4D', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 5 },
  input: { minHeight: 50, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.inputBg, paddingHorizontal: 14, fontFamily: fonts.medium, fontSize: 16, color: colors.text },
});
