/**
 * Aracım — park yeri (yalnız telefonda), giderler (CRM'de müşterinin kendi defteri), kasko değeri,
 * muayene ve poliçe tarihleri tek ekranda. `plate` verilmezse ilk araç açılır.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Platform, Pressable, Share, StyleSheet, View } from 'react-native';

import { useAddExpense, useDeleteExpense, useExpenses, usePolicies, useProfile } from '../api/hooks';
import type { ExpenseKind } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Icon, type IconName } from '../components/Icon';
import { AddButton, FormSheet, ProfileScreen, Section, type FormField, type FormValues } from '../components/profile';
import { Button, EmptyView, ErrorView, Loading, T } from '../components/ui';
import { colors } from '../theme';
import { isoDay } from '../utils/accident';
import { KINDS, byKind, monthly, parseAmount, total } from '../utils/expenses';
import { daysUntil, formatDate, formatShortDate, formatTL, relativeTime } from '../utils/format';
import { estimateInspection } from '../utils/inspection';
import { useLocal } from '../utils/localStore';
import { currentSpot, locationAvailable, mapsLink, walkLink } from '../utils/location';

type Park = { lat: number; lng: number; address: string | null; note: string | null; at: string };

const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const ICONS: Record<ExpenseKind, IconName> = { fuel: 'car', maintenance: 'wrench', tire: 'tire', fine: 'warning', parking: 'mapPin', tax: 'receipt', other: 'card' };
const FIELDS: FormField[] = [
  { key: 'kind', label: 'Tür', kind: 'choice', options: KINDS },
  { key: 'amount', label: 'Tutar (TL)', kind: 'text', placeholder: '1.850,50', maxLength: 14 },
  { key: 'date', label: 'Tarih', kind: 'date' },
  { key: 'odometer', label: 'Kilometre (isteğe bağlı)', kind: 'text', keyboard: 'number-pad', maxLength: 7 },
  { key: 'note', label: 'Not (isteğe bağlı)', kind: 'text', maxLength: 200 },
];
const NOTE_FIELD: FormField[] = [{ key: 'note', label: 'Kat, blok ya da bölüm', kind: 'text', placeholder: 'Örn. -2. kat, B14', maxLength: 80 }];
const norm = (p: string) => p.replace(/[\s.-]/g, '').toLocaleUpperCase('tr-TR');

function DateRow({ icon, label, date, estimated, last, onPress }: { icon: IconName; label: string; date: string; estimated?: boolean; last?: boolean; onPress: () => void }) {
  const left = daysUntil(date);
  const tone = left < 0 || left <= 15 ? colors.warnText : colors.text;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.row, !last && styles.divider]}>
      <Icon name={icon} size={20} color={colors.goldText} />
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="bold" size={14}>
          {label}
        </T>
        <T size={12} color={colors.muted}>
          {estimated ? `Tahmini ${formatDate(date)} · gerçek tarihi girin` : formatDate(date)}
        </T>
      </View>
      <T weight="extrabold" size={14} color={tone}>
        {left < 0 ? 'Geçti' : left === 0 ? 'Bugün' : `${left} gün`}
      </T>
    </Pressable>
  );
}

export default function AracimScreen() {
  const { plate: wanted } = useLocalSearchParams<{ plate?: string }>();
  const { customer } = useAuth();
  const profile = useProfile();
  const policies = usePolicies('active');
  const [picked, setPicked] = useState<string | null>(wanted ?? null);
  const cars = (profile.data?.vehicles ?? []).filter((v) => !v.sold_at && v.plate);
  const car = cars.find((v) => picked && norm(v.plate) === norm(picked)) ?? cars[0];
  const plate = car?.plate ?? '';

  const park = useLocal<Park | null>(`park-${customer?.id ?? 0}`, null);
  const [parking, setParking] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);

  const expenses = useExpenses(plate);
  const add = useAddExpense(plate);
  const del = useDeleteExpense(plate);
  const [form, setForm] = useState<FormValues | null>(null);
  const [showAll, setShowAll] = useState(false);
  const today = isoDay(new Date());

  const markPark = async () => {
    setParking(true);
    const s = await currentSpot(true);
    setParking(false);
    if (!s) return Alert.alert('Konum alınamadı', 'Konum iznini ve konum servisini açıp tekrar deneyin.');
    if (!park.save({ lat: s.lat, lng: s.lng, address: s.address, note: null, at: new Date().toISOString() })) Alert.alert('Kaydedilemedi', 'Telefonda yer açıp tekrar deneyin.');
  };
  const p = park.value;
  const parkCard = (
    <Section title="Park yerim" footer="Park yeriniz yalnız telefonunuzda durur.">
      {p ? (
        <View style={{ gap: 10, paddingTop: 8 }}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <View style={[styles.chip, { backgroundColor: colors.infoBg }]}>
              <Icon name="mapPin" size={20} color={colors.blue} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T weight="extrabold" size={15}>
                {p.note ?? p.address ?? 'Konum kaydedildi'}
              </T>
              <T size={12} color={colors.muted}>
                {[p.note ? p.address : null, relativeTime(p.at)].filter(Boolean).join(' · ')}
              </T>
            </View>
          </View>
          <Button label="Arabama götür" icon="mapPin" iconColor={colors.gold} height={50} onPress={() => void Linking.openURL(walkLink(p, Platform.OS)).catch(() => Alert.alert('Harita açılamadı', mapsLink(p)))} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button label="Not" variant="sand" height={44} style={{ flex: 1 }} onPress={() => setNoteOpen(true)} />
            <Button label="Paylaş" variant="sand" height={44} style={{ flex: 1 }} onPress={() => void Share.share({ message: `Araba burada: ${mapsLink(p)}${p.note ? ` (${p.note})` : ''}` })} />
            <Button label="Sil" variant="sand" height={44} style={{ flex: 1 }} onPress={() => park.save(null)} />
          </View>
          <Pressable accessibilityRole="button" disabled={parking} onPress={() => void markPark()} hitSlop={8} style={{ alignSelf: 'center', padding: 6 }}>
            <T weight="bold" size={13} color={colors.goldText}>
              {parking ? 'Konum alınıyor…' : 'Yeni yere park ettim'}
            </T>
          </Pressable>
        </View>
      ) : (
        <View style={{ paddingTop: 8 }}>
          {locationAvailable() ? <Button label="Buraya park ettim" icon="mapPin" iconColor={colors.gold} height={50} loading={parking} onPress={() => void markPark()} /> : <T size={13} color={colors.muted}>Park yeri için uygulamanın yeni sürümünü yükleyin.</T>}
        </View>
      )}
    </Section>
  );
  const noteSheet = noteOpen && p ? (
    <FormSheet visible title="Park notu" fields={NOTE_FIELD} initial={{ note: p.note }} submitLabel="Kaydet" onClose={() => setNoteOpen(false)} onSubmit={(v) => { park.save({ ...p, note: (v.note as string | null) ?? null }); setNoteOpen(false); }} />
  ) : null;

  if (profile.isLoading) return <Loading />;
  if (profile.error || !car) {
    return (
      <ProfileScreen title="Aracım">
        {parkCard}
        {profile.error ? <ErrorView message={(profile.error as Error).message} onRetry={profile.refetch} /> : <EmptyView title="Kayıtlı aracınız yok" body="Araçlarım'dan ekleyin; gider ve tarihlerini burada tutun." />}
        {!profile.error ? <Button label="Araç ekle" icon="car" onPress={() => router.push('/profile/vehicles')} /> : null}
        {noteSheet}
      </ProfileScreen>
    );
  }

  const known = profile.data?.dates?.inspections.find((x) => norm(x.plate) === norm(plate))?.date ?? null;
  const year = Number(car.model_year);
  const inspection = known ?? (year > 1950 ? estimateInspection(year) : null);
  const mine = (policies.data ?? []).filter((x) => ['KSK', 'TRF'].includes(x.type_code) && norm(x.subject).includes(norm(plate)));
  const goVehicles = () => router.push('/profile/vehicles');

  const list = expenses.data ?? [];
  const months = monthly(list, today);
  const max = Math.max(...months.map((m) => m.total), 1);
  const kinds = byKind(list, today.slice(0, 4));
  const thisMonth = months[months.length - 1].total;
  const shown = showAll ? list : list.slice(0, 5);

  const submit = (v: FormValues): string | void => {
    const amount = parseAmount(String(v.amount ?? ''));
    const date = v.date as string | null;
    const km = v.odometer ? Number(String(v.odometer).replace(/\D/g, '')) : null;
    if (!v.kind) return 'Gider türünü seçin.';
    if (!amount) return 'Tutarı 1.850,50 biçiminde yazın.';
    if (!date || date > today) return 'Tarih bugünden sonra olamaz.';
    add.mutate(
      { plate, kind: v.kind as ExpenseKind, amount, date, odometer: km, note: (v.note as string | null) ?? null },
      { onSuccess: () => setForm(null) },
    );
  };
  const askDelete = (id: number, label: string) =>
    Alert.alert('Gider silinsin mi?', label, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => del.mutate(id, { onError: (e) => Alert.alert('Silinemedi', (e as Error).message) }) },
    ]);

  return (
    <ProfileScreen title={plate} sub={[car.brand_model, car.model_year].filter(Boolean).join(' · ') || 'Aracım'} refreshing={expenses.isRefetching} onRefresh={() => { void expenses.refetch(); void profile.refetch(); }}>
      {cars.length > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup">
          {cars.map((v) => {
            const on = v.plate === plate;
            return (
              <Pressable key={v.plate} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => setPicked(v.plate)} style={[styles.pick, on && { backgroundColor: colors.navy, borderColor: colors.navy }]}>
                <T weight="bold" size={13} color={on ? '#FFFFFF' : colors.text}>
                  {v.plate}
                </T>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {parkCard}

      <Section title="Tarihler ve değer">
        {inspection ? <DateRow icon="calendar" label="Araç muayenesi" date={inspection} estimated={!known} onPress={goVehicles} /> : null}
        {mine.map((x) => (
          <DateRow key={x.id} icon="shield" label={`${x.type} poliçesi`} date={x.end_date} onPress={() => router.push({ pathname: '/policy/[id]', params: { id: String(x.id) } })} />
        ))}
        <Pressable accessibilityRole="button" onPress={goVehicles} style={styles.row}>
          <Icon name="card" size={20} color={colors.goldText} />
          <T weight="bold" size={14} style={{ flex: 1 }}>
            Kasko değeri
          </T>
          <T weight="extrabold" size={14}>
            {car.kasko_value ? `≈ ${formatTL(car.kasko_value.amount)}` : 'Listede yok'}
          </T>
        </Pressable>
      </Section>

      <Section title="Giderlerim" footer="Giderlerinizi yalnız siz görürsünüz.">
        {expenses.isLoading ? (
          <Loading />
        ) : expenses.error ? (
          <T size={13} color={colors.muted} style={{ paddingVertical: 10 }}>
            {(expenses.error as Error).message}
          </T>
        ) : (
          <View style={{ gap: 14, paddingTop: 8 }}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T size={12} color={colors.muted}>
                  Bu ay
                </T>
                <T weight="extrabold" size={24} numberOfLines={1} adjustsFontSizeToFit>
                  {formatTL(thisMonth)}
                </T>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T size={12} color={colors.muted}>
                  {`${today.slice(0, 4)} toplamı`}
                </T>
                <T weight="extrabold" size={24} numberOfLines={1} adjustsFontSizeToFit>
                  {formatTL(total(list, today.slice(0, 4)))}
                </T>
              </View>
            </View>
            {list.length ? (
              <View style={{ gap: 6 }}>
                {months.map((m) => (
                  <View key={m.month} accessible accessibilityLabel={`${AY[Number(m.month.slice(5)) - 1]} ${m.month.slice(0, 4)}: ${formatTL(m.total)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <T size={12} color={colors.muted} style={{ width: 30 }}>
                      {AY[Number(m.month.slice(5)) - 1]}
                    </T>
                    <View style={{ flex: 1, height: 10 }}>
                      {m.total > 0 ? <View style={{ width: `${Math.max(2, (m.total / max) * 100)}%`, height: 10, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: colors.gold }} /> : null}
                    </View>
                    <T weight="bold" size={12} style={{ width: 84, textAlign: 'right' }}>
                      {m.total > 0 ? formatTL(m.total, { cents: false }) : '—'}
                    </T>
                  </View>
                ))}
              </View>
            ) : (
              <T size={13} color={colors.muted}>
                Yakıt, bakım, lastik ve cezaları ekleyin; aylık toplamınız burada görünsün.
              </T>
            )}
            {kinds.length > 1 ? (
              <T size={13} color={colors.muted} style={{ lineHeight: 20 }}>
                {`Bu yıl: ${kinds.map((k) => `${k.label} ${formatTL(k.total, { cents: false })}`).join(' · ')}`}
              </T>
            ) : null}
            {shown.length ? (
              <View>
                {shown.map((x, i) => (
                  <View key={x.id} style={[styles.row, i < shown.length - 1 && styles.divider]}>
                    <Icon name={ICONS[x.kind] ?? 'card'} size={18} color={colors.goldText} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <T weight="bold" size={14}>
                        {x.kind_label}
                      </T>
                      <T size={12} color={colors.muted} numberOfLines={1}>
                        {[x.date.startsWith(today.slice(0, 4)) ? formatShortDate(x.date) : formatDate(x.date), x.odometer ? `${x.odometer.toLocaleString('tr-TR')} km` : null, x.note].filter(Boolean).join(' · ')}
                      </T>
                    </View>
                    <T weight="extrabold" size={14}>
                      {formatTL(x.amount)}
                    </T>
                    <Pressable accessibilityRole="button" accessibilityLabel={`${x.kind_label} giderini sil`} hitSlop={12} onPress={() => askDelete(x.id, `${x.kind_label} · ${formatTL(x.amount)} · ${formatDate(x.date)}`)}>
                      <Icon name="trash" size={16} color={colors.muted} />
                    </Pressable>
                  </View>
                ))}
                {list.length > 5 ? (
                  <Pressable accessibilityRole="button" onPress={() => setShowAll(!showAll)} hitSlop={8} style={{ alignSelf: 'center', padding: 8 }}>
                    <T weight="bold" size={13} color={colors.goldText}>
                      {showAll ? 'Daha az göster' : `Tümünü göster (${list.length})`}
                    </T>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
            <AddButton label="Gider ekle" onPress={() => { add.reset(); setForm({ kind: 'fuel', date: today }); }} />
          </View>
        )}
      </Section>

      <Button label="Kaza asistanı" icon="shieldAlert" variant="outlineWarn" height={48} onPress={() => router.push('/accident')} />
      <Button label="Araç bilgilerim" icon="car" variant="sand" height={48} onPress={goVehicles} />

      {form ? <FormSheet visible title="Gider ekle" fields={FIELDS} initial={form} submitLabel="Kaydet" saving={add.isPending} error={add.error ? (add.error as Error).message : null} onClose={() => setForm(null)} onSubmit={submit} /> : null}
      {noteSheet}
    </ProfileScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  chip: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  pick: { height: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, justifyContent: 'center' },
});
