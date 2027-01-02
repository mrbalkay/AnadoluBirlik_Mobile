/**
 * Seyahat modu — ülke ve tarih girilir; sigorta, pasaport ve yola çıkış listesi hazırlanır.
 * Plan yalnız telefonda durur; teklif istenince temsilciye not olarak gider.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';

import { usePolicies, useProfile, useQuoteRequest } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { Icon } from '../components/Icon';
import { ProfileScreen, Section, isoToTr, maskDate, trToIso } from '../components/profile';
import { Button, T } from '../components/ui';
import { colors, fonts, glass } from '../theme';
import { isoDay } from '../utils/accident';
import { daysUntil, formatDate } from '../utils/format';
import { useLocal } from '../utils/localStore';
import { CONSULAR, OTHER, checklist, countryOf, nights, passportWarning, quoteNote, searchCountries, travelPolicy, type Trip } from '../utils/travel';
import { AmbientLight } from '../components/AmbientLight';

const POPULAR = ['DE', 'GR', 'IT', 'FR', 'GB', 'US', 'AE', 'KKTC'];

function Editor({ initial, onSave, onCancel }: { initial: Trip | null; onSave: (t: Trip) => void; onCancel?: () => void }) {
  const [q, setQ] = useState('');
  const [country, setCountry] = useState(initial?.country ?? '');
  const [start, setStart] = useState(isoToTr(initial?.start));
  const [end, setEnd] = useState(isoToTr(initial?.end));
  const [people, setPeople] = useState(initial?.people ?? 1);
  const [car, setCar] = useState(initial?.car ?? false);
  const found = q.trim() ? [...searchCountries(q).slice(0, 8), OTHER] : [...new Set([...(country ? [country] : []), ...POPULAR])].map(countryOf);

  const save = () => {
    const [s, e] = [trToIso(start), trToIso(end)];
    if (!country) return Alert.alert('Ülke seçin', 'Nereye gittiğinizi seçin.');
    if (!s || !e || s === 'invalid' || e === 'invalid') return Alert.alert('Tarihleri kontrol edin', 'Gidiş ve dönüşü GG.AA.YYYY biçiminde yazın.');
    if (e < s) return Alert.alert('Tarihleri kontrol edin', 'Dönüş, gidişten önce olamaz.');
    if (e < isoDay(new Date())) return Alert.alert('Tarihleri kontrol edin', 'Dönüş tarihi geçmiş görünüyor.');
    const same = initial?.country === country && initial.start === s && initial.end === e && initial.people === people && initial.car === car;
    onSave({ country, start: s, end: e, people, car, done: initial?.done ?? [], quoted: same ? initial?.quoted : false });
  };

  return (
    <>
      <Section title="Nereye?">
        <View style={{ gap: 10, paddingTop: 8 }}>
          <TextInput accessibilityLabel="Ülke ara" value={q} onChangeText={setQ} placeholder="Ülke ara" placeholderTextColor={colors.placeholder} autoCorrect={false} style={styles.input} />
          <View style={styles.wrap} accessibilityRole="radiogroup">
            {found.map((k) => {
              const on = k.code === country;
              return (
                <Pressable key={k.code} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => { setCountry(k.code); setQ(''); }} style={[styles.chip, on && styles.on]}>
                  <T weight="bold" size={14} color={on ? '#FFFFFF' : colors.text}>
                    {`${k.flag} ${k.name}`.trim()}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Section>
      <Section title="Ne zaman, kaç kişi?">
        <View style={{ gap: 12, paddingTop: 8 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {([['Gidiş', start, setStart], ['Dönüş', end, setEnd]] as const).map(([label, v, set]) => (
              <View key={label} style={{ flex: 1, gap: 6 }}>
                <T weight="bold" size={13} color={colors.muted}>
                  {label}
                </T>
                <TextInput accessibilityLabel={`${label} tarihi`} value={v} onChangeText={(t) => set(maskDate(t))} keyboardType="number-pad" maxLength={10} placeholder="GG.AA.YYYY" placeholderTextColor={colors.placeholder} style={styles.input} />
              </View>
            ))}
          </View>
          <View style={styles.row}>
            <T weight="bold" size={15} style={{ flex: 1 }}>
              Kişi sayısı
            </T>
            <Pressable accessibilityRole="button" accessibilityLabel="Azalt" onPress={() => setPeople(Math.max(1, people - 1))} style={styles.step}>
              <T weight="extrabold" size={20}>
                −
              </T>
            </Pressable>
            <T weight="extrabold" size={18} style={{ minWidth: 26, textAlign: 'center' }}>
              {people}
            </T>
            <Pressable accessibilityRole="button" accessibilityLabel="Artır" onPress={() => setPeople(Math.min(20, people + 1))} style={styles.step}>
              <T weight="extrabold" size={20}>
                +
              </T>
            </Pressable>
          </View>
          <View style={styles.row}>
            <T weight="bold" size={15} style={{ flex: 1 }}>
              Kendi aracımla gidiyorum
            </T>
            <Switch value={car} onValueChange={setCar} trackColor={{ true: colors.navy, false: colors.track }} thumbColor="#FFFFFF" accessibilityLabel="Kendi aracımla gidiyorum" />
          </View>
        </View>
      </Section>
      <Button label={initial ? 'Kaydet' : 'Hazırlığı başlat'} icon="plane" iconColor={colors.gold} onPress={save} />
      {onCancel ? <Button label="Vazgeç" variant="sand" height={48} onPress={onCancel} /> : null}
    </>
  );
}

export default function SeyahatScreen() {
  const { customer } = useAuth();
  const trip = useLocal<Trip | null>(`seyahat-${customer?.id ?? 0}`, null);
  const [editing, setEditing] = useState(false);
  const policies = usePolicies('active');
  const profile = useProfile();
  const quote = useQuoteRequest();
  const t = trip.value;
  const save = (v: Trip | null) => {
    if (!trip.save(v)) Alert.alert('Kaydedilemedi', 'Telefonda yer açıp tekrar deneyin.');
  };

  if (!t || editing) {
    return (
      <ProfileScreen title="Seyahatim" sub="Planınız yalnız telefonunuzda durur.">
        <Editor initial={t} onSave={(v) => { save(v); setEditing(false); }} onCancel={t ? () => setEditing(false) : undefined} />
      </ProfileScreen>
    );
  }

  const k = countryOf(t.country);
  const left = daysUntil(t.start);
  const over = daysUntil(t.end) < 0;
  const policy = travelPolicy(policies.data ?? [], t);
  const passport = passportWarning(profile.data?.dates?.passport_expiry, t);
  const list = checklist(t);
  const isDone = (id: string) => t.done.includes(id) || (id === 'insurance' && !!policy);
  const done = list.filter((x) => isDone(x.id)).length;

  const askQuote = () =>
    quote.mutate(
      { type: 'seyahat', note: quoteNote(t), document_ids: [] },
      {
        onSuccess: () => {
          save({ ...t, quoted: true });
          Alert.alert('Talebiniz alındı', 'Temsilciniz seyahat sigortası teklifinizi hazırlayıp bildirecek.');
        },
        onError: (e) => Alert.alert('Gönderilemedi', (e as Error).message),
      },
    );
  const call = (n: string) => void Linking.openURL(`tel:${n}`).catch(() => Alert.alert('Arama başlatılamadı', n));

  // Yola çıkmadan aranırsa Türkiye'deki aynı numara (112) açılır
  const callThere = (n: string) =>
    left > 0
      ? Alert.alert(`${n} orada geçerli`, `Şu an ararsanız ${k.name} değil, bulunduğunuz ülke açılır.`, [
          { text: 'Vazgeç', style: 'cancel' },
          { text: 'Yine de ara', onPress: () => call(n) },
        ])
      : call(n);

  return (
    <ProfileScreen title={`${k.flag} ${k.name}`.trim()} sub={`${formatDate(t.start)} – ${formatDate(t.end)} · ${nights(t)} gece · ${t.people} kişi`}>
      <View style={styles.hero}>
        <AmbientLight tone="navy" />
        <Icon name="plane" size={26} color={colors.gold} />
        <View style={{ flex: 1, gap: 2 }}>
          <T weight="extrabold" size={22} color="#FFFFFF">
            {over ? 'Hoş geldiniz' : left > 0 ? `${left} gün kaldı` : left === 0 ? 'Bugün yola çıkıyorsunuz' : 'İyi yolculuklar'}
          </T>
          <T size={13} color={colors.onNavyMuted}>
            {over ? 'Bu seyahat bitti.' : `${done} / ${list.length} hazırlık tamam`}
          </T>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Seyahati düzenle" hitSlop={8} onPress={() => setEditing(true)} style={styles.edit}>
          <Icon name="pencil" size={18} color="#FFFFFF" />
        </Pressable>
      </View>

      {over ? null : policy ? (
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/policy/[id]', params: { id: String(policy.id) } })} style={[styles.box, { backgroundColor: colors.okBg }]}>
          <Icon name="shield" size={22} color={colors.okText} />
          <View style={{ flex: 1, gap: 2 }}>
            <T weight="extrabold" size={14}>
              Seyahat sigortanız bu tarihleri kapsıyor
            </T>
            <T size={12} color={colors.muted}>
              {`${policy.company} · bitiş ${formatDate(policy.end_date)}`}
            </T>
          </View>
          <Icon name="chevronRight" size={18} color={colors.muted} />
        </Pressable>
      ) : (
        <View style={[styles.box, { backgroundColor: colors.warnBg, flexDirection: 'column', alignItems: 'stretch' }]}>
          <T weight="extrabold" size={15}>
            Bu tarihler için seyahat sigortanız yok
          </T>
          <T size={13} color={colors.muted} style={{ lineHeight: 19 }}>
            {k.schengen ? 'Schengen vizesi en az 30.000 € sağlık teminatı ister.' : 'Yurt dışında hastane masrafını cebinizden ödemeyin.'}
          </T>
          <Button label={t.quoted ? 'Teklif istendi' : 'Temsilcimden teklif iste'} icon={t.quoted ? 'check' : 'send'} iconColor={colors.gold} height={50} disabled={t.quoted} loading={quote.isPending} onPress={askQuote} />
        </View>
      )}

      {!over && passport ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/reminders')} style={[styles.box, { backgroundColor: colors.warnBg }]}>
          <Icon name="passport" size={22} color={colors.warnText} />
          <T weight="bold" size={13} style={{ flex: 1, lineHeight: 19 }}>
            {passport}
          </T>
        </Pressable>
      ) : null}

      {over ? null : (
        <Section title="Yola çıkmadan" footer={profile.data?.dates?.passport_expiry ? undefined : 'Pasaport bitiş tarihinizi Hatırlatmalar’a girerseniz süresini de kontrol ederiz.'}>
          {list.map((x, i) => {
            const on = isDone(x.id);
            return (
              <Pressable
                key={x.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => save({ ...t, done: t.done.includes(x.id) ? t.done.filter((d) => d !== x.id) : [...t.done, x.id] })}
                style={[styles.todo, i < list.length - 1 && styles.divider]}
              >
                <View style={[styles.check, on && { backgroundColor: colors.okText, borderColor: colors.okText }]}>{on ? <Icon name="check" size={16} color={colors.card} strokeWidth={3} /> : null}</View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T weight="bold" size={14} color={on ? colors.muted : colors.text}>
                    {x.label}
                  </T>
                  {x.hint && !on ? (
                    <T size={12} color={colors.muted} style={{ lineHeight: 17 }}>
                      {x.hint}
                    </T>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </Section>
      )}

      <Section title="Orada yardım gerekirse" footer="Numaraları gitmeden doğrulayın; ülkeler değiştirebilir.">
        {k.emergency
          ? k.emergency.split(' · ').map((e) => (
              <Pressable key={e} accessibilityRole="button" onPress={() => callThere(e.split(' ')[0])} style={[styles.todo, styles.divider]}>
                <Icon name="siren" size={20} color={colors.warnText} />
                <T weight="bold" size={14} style={{ flex: 1 }}>
                  {`Acil${e.includes(' ') ? ` · ${e.split(' ')[1]}` : ''}`}
                </T>
                <T weight="extrabold" size={16}>
                  {e.split(' ')[0]}
                </T>
              </Pressable>
            ))
          : null}
        <Pressable accessibilityRole="button" onPress={() => call(CONSULAR)} style={styles.todo}>
          <Icon name="phone" size={20} color={colors.goldText} />
          <View style={{ flex: 1, gap: 2 }}>
            <T weight="bold" size={14}>
              Dışişleri Konsolosluk Çağrı Merkezi
            </T>
            <T size={12} color={colors.muted}>
              +90 312 292 29 29 · 7/24
            </T>
          </View>
        </Pressable>
      </Section>

      <Button
        label={over ? 'Yeni seyahat planla' : 'Seyahati sil'}
        variant="sand"
        height={48}
        onPress={() =>
          over
            ? save(null)
            : Alert.alert('Seyahat silinsin mi?', 'Hazırlık listeniz de silinir.', [
                { text: 'Vazgeç', style: 'cancel' },
                { text: 'Sil', style: 'destructive', onPress: () => save(null) },
              ])
        }
      />
    </ProfileScreen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  on: { backgroundColor: colors.navy, borderColor: colors.navy },
  input: { minHeight: 50, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: 14, fontFamily: fonts.medium, fontSize: 16, color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  step: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
  hero: { ...glass.navy, overflow: 'hidden', borderRadius: 20, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 },
  edit: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  box: { borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  todo: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, minHeight: 48 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  check: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
});
