/**
 * Müşteri bilgileri ekranlarının ortak parçaları: başlık, bölüm kartı,
 * alan satırı, "onay bekliyor" şeridi ve tek bir düzenleme penceresi.
 *
 * Karma onay (tasarım: docs/superpowers/specs/2026-11-30-musteri-bilgileri-design.md):
 * iletişim ve izinler anında yazılır; kimlik, aile, araç ve konut temsilci onayına gider.
 */
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { PendingRequest } from '../api/types';
import { colors, fonts } from '../theme';
import { formatDate } from '../utils/format';
import { useStatusBar } from '../utils/useStatusBar';
import { Icon, type IconName } from './Icon';
import { Button, T, Watermark } from './ui';

export function ProfileScreen({ title, sub, children, refreshing, onRefresh }: { title: string; sub?: string; children: ReactNode; refreshing?: boolean; onRefresh?: () => void }) {
  const insets = useSafeAreaInsets();
  useStatusBar('dark');
  return (
    <View style={{ flex: 1, backgroundColor: colors.ivory }}>
      <Watermark />
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: insets.bottom + 32, gap: 14 }}
        refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} /> : undefined}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
          <Icon name="chevronLeft" size={20} />
        </Pressable>
        <View style={{ marginHorizontal: 4, gap: 4 }}>
          <T weight="extrabold" size={28} accessibilityRole="header" style={{ letterSpacing: -0.5 }}>
            {title}
          </T>
          {sub ? (
            <T size={13} color={colors.muted} style={{ lineHeight: 19 }}>
              {sub}
            </T>
          ) : null}
        </View>
        {children}
      </ScrollView>
    </View>
  );
}

export function Section({ title, tag, tagTone = 'info', children, footer }: { title: string; tag?: string; tagTone?: 'ok' | 'info'; children: ReactNode; footer?: string }) {
  return (
    <View style={styles.card}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12, paddingBottom: 4 }}>
        <T weight="extrabold" size={12} color={colors.goldText} style={{ letterSpacing: 1.2 }}>
          {title.toLocaleUpperCase('tr-TR')}
        </T>
        {tag ? (
          <View style={{ backgroundColor: tagTone === 'ok' ? colors.okBg : colors.infoBg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
            <T weight="bold" size={11} color={tagTone === 'ok' ? colors.okText : colors.blue}>
              {tag}
            </T>
          </View>
        ) : null}
      </View>
      {children}
      {footer ? (
        <T size={12} color={colors.muted} style={{ lineHeight: 18, paddingVertical: 12 }}>
          {footer}
        </T>
      ) : (
        <View style={{ height: 6 }} />
      )}
    </View>
  );
}

export function FieldRow({ label, value, onPress, last }: { label: string; value: string | null | undefined; onPress?: () => void; last?: boolean }) {
  const body = (
    <>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="semibold" size={12} color={colors.muted}>
          {label}
        </T>
        <T weight="bold" size={15} color={value ? colors.text : colors.muted}>
          {value || 'Belirtilmemiş'}
        </T>
      </View>
      {onPress ? <Icon name="pencil" size={18} color={colors.goldText} /> : null}
    </>
  );
  const style = [styles.field, !last && styles.divider];
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} düzenle`} onPress={onPress} style={({ pressed }) => [...style, pressed && { opacity: 0.7 }]}>
      {body}
    </Pressable>
  ) : (
    <View style={style}>{body}</View>
  );
}

/** Dokununca açılan satır (menü, bağlantı) */
export function LinkRow({ icon, label, value, onPress, last, role = 'link' }: { icon?: IconName; label: string; value?: string; onPress?: () => void; last?: boolean; role?: 'link' | 'button' }) {
  const body = (
    <>
      {icon ? <Icon name={icon} size={20} color={colors.goldText} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="bold" size={15}>
          {label}
        </T>
        {value ? (
          <T size={13} color={colors.muted} style={{ lineHeight: 19 }}>
            {value}
          </T>
        ) : null}
      </View>
      {onPress ? <Icon name="chevronRight" size={18} color={colors.muted} /> : null}
    </>
  );
  const style = [styles.link, !last && styles.divider];
  return onPress ? (
    <Pressable accessibilityRole={role} onPress={onPress} style={({ pressed }) => [...style, pressed && { opacity: 0.7 }]}>
      {body}
    </Pressable>
  ) : (
    <View style={style}>{body}</View>
  );
}

/** Bölümde temsilci onayı bekleyen değişiklik varsa */
export function PendingBanner({ request, onCancel, cancelling }: { request: PendingRequest | null | undefined; onCancel: () => void; cancelling?: boolean }) {
  if (!request) return null;
  return (
    <View style={styles.pending} accessibilityRole="summary">
      <Icon name="clock" size={20} color={colors.warnText} />
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="extrabold" size={13} color={colors.warnText}>
          Onay bekleyen değişikliğiniz var
        </T>
        <T size={12} color={colors.muted}>
          {formatDate(request.created_at.slice(0, 10))} tarihinde temsilcinize iletildi. Onaylanınca burada görünecek.
        </T>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Talebi geri çek" onPress={onCancel} disabled={cancelling} style={styles.cancel}>
        <T weight="extrabold" size={12} color={colors.warnText}>
          {cancelling ? '…' : 'Geri çek'}
        </T>
      </Pressable>
    </View>
  );
}

/** Liste öğesi kartı (çocuk, araç, konut, evcil hayvan) */
export function ItemCard({ icon, tint, color, title, meta, onEdit, onRemove }: { icon: IconName; tint: string; color: string; title: string; meta: string; onEdit?: () => void; onRemove?: () => void }) {
  return (
    <View style={styles.item}>
      <View style={[styles.chip, { backgroundColor: tint }]}>
        <Icon name={icon} size={20} color={color} />
      </View>
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
        <T weight="extrabold" size={15} numberOfLines={1}>
          {title}
        </T>
        <T size={12} color={colors.muted} numberOfLines={2}>
          {meta}
        </T>
      </View>
      {onEdit ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${title} düzenle`} onPress={onEdit} style={styles.iconBtn}>
          <Icon name="pencil" size={18} color={colors.goldText} />
        </Pressable>
      ) : null}
      {onRemove ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${title} kaldır`} onPress={onRemove} style={styles.iconBtn}>
          <Icon name="trash" size={18} color={colors.warnText} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function AddButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.add, (pressed || disabled) && { opacity: 0.6 }]}>
      <Icon name="plus" size={18} color={colors.goldText} strokeWidth={2.2} />
      <T weight="extrabold" size={14} color={colors.goldText}>
        {label}
      </T>
    </Pressable>
  );
}

// ── Düzenleme penceresi ────────────────────────────────────────────────────
export type FormField =
  | { key: string; label: string; kind: 'text'; placeholder?: string; keyboard?: 'default' | 'email-address' | 'phone-pad' | 'number-pad'; autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters'; maxLength?: number; multiline?: boolean }
  | { key: string; label: string; kind: 'date'; placeholder?: string }
  | { key: string; label: string; kind: 'choice'; options: { value: string; label: string }[] }
  | { key: string; label: string; kind: 'switch' };

export type FormValues = Record<string, string | boolean | null>;

/** "14.03.1988" ↔ "1988-03-14" */
export function isoToTr(v: string | null | undefined): string {
  if (!v) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : v;
}
export function trToIso(v: string): string | null | 'invalid' {
  const s = v.trim();
  if (!s) return null;
  const m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(s);
  if (!m) return 'invalid';
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d || y < 1900 || y > 2100) return 'invalid';
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function maskDate(v: string): string {
  const d = v.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}.${d.slice(2)}`;
  return `${d.slice(0, 2)}.${d.slice(2, 4)}.${d.slice(4)}`;
}

export function FormSheet({
  visible,
  title,
  note,
  fields,
  initial,
  submitLabel,
  saving,
  error,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  title: string;
  note?: string;
  fields: FormField[];
  initial: FormValues;
  submitLabel: string;
  saving?: boolean;
  error?: string | null;
  onClose: () => void;
  /** Tarih alanları ISO'ya çevrilmiş hâlde gelir; doğrulama hatasını metin olarak döndürün */
  onSubmit: (v: FormValues) => string | void;
}) {
  const insets = useSafeAreaInsets();
  const [vals, setVals] = useState<FormValues>(() => toForm(fields, initial));
  const [localErr, setLocalErr] = useState<string | null>(null);
  // İçeriğe göre karşılaştır: üst bileşen her çizimde yeni bir `{}` verse de yazılanlar silinmesin;
  // pencere başka bir öğe için açıldığında (içerik değişince) alanlar yenilenir.
  const initialKey = JSON.stringify(initial);
  const [lastKey, setLastKey] = useState(initialKey);
  if (lastKey !== initialKey) {
    setLastKey(initialKey);
    setVals(toForm(fields, initial));
    setLocalErr(null);
  }

  const submit = () => {
    const out: FormValues = { ...vals };
    for (const f of fields) {
      if (f.kind === 'date') {
        const iso = trToIso(String(vals[f.key] ?? ''));
        if (iso === 'invalid') return setLocalErr(`${f.label} GG.AA.YYYY biçiminde olmalı.`);
        out[f.key] = iso;
      } else if (f.kind === 'text') {
        const s = String(vals[f.key] ?? '').trim();
        out[f.key] = s === '' ? null : s;
      }
    }
    const e = onSubmit(out);
    setLocalErr(e || null);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'} onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.ivory }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: Platform.OS === 'ios' ? 20 : insets.top + 12, paddingBottom: insets.bottom + 24, gap: 14 }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <T weight="extrabold" size={22} accessibilityRole="header" style={{ flex: 1 }}>
              {title}
            </T>
            <Pressable accessibilityRole="button" accessibilityLabel="Kapat" onPress={onClose} style={styles.close}>
              <T weight="bold" size={20}>
                ×
              </T>
            </Pressable>
          </View>
          {note ? (
            <View style={{ backgroundColor: colors.infoBg, borderRadius: 14, padding: 12 }}>
              <T size={13} color={colors.text} style={{ lineHeight: 19 }}>
                {note}
              </T>
            </View>
          ) : null}
          {fields.map((f) => (
            <View key={f.key} style={{ gap: 6 }}>
              <T weight="bold" size={13} color={colors.muted}>
                {f.label}
              </T>
              {f.kind === 'choice' ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {f.options.map((o) => {
                    const on = vals[f.key] === o.value;
                    return (
                      <Pressable key={o.value} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setVals({ ...vals, [f.key]: on ? null : o.value })} style={[styles.opt, on && styles.optOn]}>
                        <T weight="bold" size={14} color={on ? '#FFFFFF' : colors.text}>
                          {o.label}
                        </T>
                      </Pressable>
                    );
                  })}
                </View>
              ) : f.kind === 'switch' ? (
                <Switch value={!!vals[f.key]} onValueChange={(v) => setVals({ ...vals, [f.key]: v })} trackColor={{ true: colors.navy, false: colors.track }} thumbColor="#FFFFFF" accessibilityLabel={f.label} />
              ) : (
                <TextInput
                  accessibilityLabel={f.label}
                  value={String(vals[f.key] ?? '')}
                  onChangeText={(t) => setVals({ ...vals, [f.key]: f.kind === 'date' ? maskDate(t) : t })}
                  placeholder={f.kind === 'date' ? (f.placeholder ?? 'GG.AA.YYYY') : f.placeholder}
                  placeholderTextColor={colors.placeholder}
                  keyboardType={f.kind === 'date' ? 'number-pad' : (f.keyboard ?? 'default')}
                  autoCapitalize={f.kind === 'text' ? (f.autoCapitalize ?? 'sentences') : 'none'}
                  maxLength={f.kind === 'date' ? 10 : f.maxLength}
                  multiline={f.kind === 'text' && f.multiline}
                  autoCorrect={false}
                  style={[styles.input, f.kind === 'text' && f.multiline && { height: 88, paddingTop: 12, textAlignVertical: 'top' }]}
                />
              )}
            </View>
          ))}
          {localErr || error ? (
            <T weight="bold" size={13} color={colors.warnText}>
              {localErr || error}
            </T>
          ) : null}
          <Button label={submitLabel} onPress={submit} loading={saving} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function toForm(fields: FormField[], initial: FormValues): FormValues {
  const v: FormValues = {};
  for (const f of fields) {
    const x = initial[f.key];
    v[f.key] = f.kind === 'date' ? isoToTr(x as string | null) : f.kind === 'switch' ? !!x : (x ?? (f.kind === 'text' ? '' : null));
  }
  return v;
}

export const GENDER_OPTIONS = [
  { value: 'female', label: 'Kadın' },
  { value: 'male', label: 'Erkek' },
];
export const genderLabel = (g: string | null | undefined) => (g === 'female' ? 'Kadın' : g === 'male' ? 'Erkek' : null);

const styles = StyleSheet.create({
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.card, borderRadius: 20, paddingHorizontal: 16 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, minHeight: 56 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 10 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  pending: { backgroundColor: colors.warnBg, borderRadius: 16, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  cancel: { height: 36, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.card, justifyContent: 'center' },
  item: { backgroundColor: colors.card, borderRadius: 18, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  chip: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
  add: { height: 52, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.gold, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  opt: { height: 44, paddingHorizontal: 16, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, justifyContent: 'center' },
  optOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  input: { minHeight: 50, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: 14, fontFamily: fonts.medium, fontSize: 16, color: colors.text },
});
