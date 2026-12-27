/**
 * Kaza asistanı — kaza yerinde adım adım: güvenlik, yer, fotoğraf listesi, karşı taraf, tutanak, gönder.
 * Her değişiklik telefona yazılır: internet yoksa ya da uygulama kapanırsa kaldığı yerden sürer.
 * Gönderince mevcut hasar ucu kullanılır (claims); temsilciye tek dosya düşer.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Switch, TextInput, View, type TextInputProps } from 'react-native';

import { ApiError, uploadDocument } from '../api/client';
import { useCreateClaim, usePolicies } from '../api/hooks';
import type { CustomerDocument, LocalFile } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { DocumentSheet } from '../components/DocumentSheet';
import { Icon } from '../components/Icon';
import { ProfileScreen, isoToTr, trToIso } from '../components/profile';
import { Button, T } from '../components/ui';
import { colors, fonts } from '../theme';
import { MAX_SHOTS, blocker, missing, newDraft, shotsFor, toClaim, uploadShots, type AccidentDraft, type ShotId } from '../utils/accident';
import { dropPhoto, keepPhoto, photoUri, readLocal, removeLocal, writeLocal } from '../utils/localStore';
import { currentSpot, locationAvailable } from '../utils/location';

const STEPS = ['Önce güvenlik', 'Yer ve zaman', 'Fotoğraflar', 'Karşı taraf', 'Tutanak ve olay', 'Kontrol ve gönder'];
const REPORTS: { id: NonNullable<AccidentDraft['report']>; label: string }[] = [
  { id: 'agreed', label: 'Anlaşmalı tutanak' },
  { id: 'police', label: 'Polis / jandarma' },
  { id: 'none', label: 'Tutanak yok' },
];
const SAFETY = [
  'Dörtlüleri yakın, yeleği giyin, üçgeni aracın gerisine koyun.',
  'Kendinizi yolun dışında güvenli bir yere alın.',
  'Tehlike yoksa araçları oynatmadan fotoğraf çekin.',
  'Yaralı, alkol şüphesi, kaçan araç ya da anlaşmazlık varsa 112\'yi arayıp polis isteyin.',
];
const MOTOR = ['KSK', 'TRF'];

const call = (n: string) => Linking.openURL(`tel:${n}`).catch(() => Alert.alert('Arama başlatılamadı', n));
const maskDate = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('.');
};
const maskTime = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 4);
  return d.length <= 2 ? d : `${d.slice(0, 2)}:${d.slice(2)}`;
};

function Input({ label, multiline, ...rest }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <T weight="bold" size={13} color={colors.muted}>
        {label}
      </T>
      <TextInput accessibilityLabel={label} placeholderTextColor={colors.placeholder} multiline={multiline} style={[styles.input, multiline && { height: 110, paddingTop: 12, textAlignVertical: 'top' }]} {...rest} />
    </View>
  );
}

function Toggle({ label, value, onChange, warn }: { label: string; value: boolean; onChange: (v: boolean) => void; warn?: boolean }) {
  return (
    <View style={styles.toggle}>
      <T weight="bold" size={15} style={{ flex: 1 }}>
        {label}
      </T>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: warn ? colors.warnBar : colors.navy, false: colors.track }} thumbColor="#FFFFFF" accessibilityLabel={label} />
    </View>
  );
}

export default function KazaAsistaniScreen() {
  const { customer } = useAuth();
  const key = `kaza-${customer?.id ?? 0}`;
  const policies = usePolicies('active');
  const create = useCreateClaim();
  const [d, setD] = useState<AccidentDraft>(() => readLocal<AccidentDraft>(key) ?? newDraft());
  const [dateText, setDateText] = useState(() => isoToTr(d.date));
  const [shot, setShot] = useState<ShotId | null>(null);
  const [locating, setLocating] = useState(false);
  const [sent, setSent] = useState<number | null>(null);
  const busy = sent !== null;

  const motor = useMemo(() => (policies.data ?? []).filter((p) => MOTOR.includes(p.type_code)), [policies.data]);

  const put = (next: AccidentDraft) => {
    setD(next);
    writeLocal(key, next);
  };
  // Güncel taslağın üzerine yazar: konum beklenirken yazılan metin kaybolmaz
  const set = (p: Partial<AccidentDraft>) =>
    setD((cur) => {
      const next = { ...cur, ...p };
      writeLocal(key, next);
      return next;
    });
  const setOther = (p: Partial<AccidentDraft['other']>) => set({ other: { ...d.other, ...p } });

  const locate = async () => {
    setLocating(true);
    const s = await currentSpot(true);
    setLocating(false);
    if (!s) return Alert.alert('Konum alınamadı', 'Konum izni verilmemiş ya da konum kapalı. Kaza yerini yazarak devam edebilirsiniz.');
    set({ lat: s.lat, lng: s.lng, place: d.place.trim() ? d.place : (s.address ?? '') });
  };

  const addShot = (id: ShotId, f: LocalFile) => {
    try {
      const pdf = f.mime === 'application/pdf';
      const name = `kaza-${id}-${Date.now()}.${pdf ? 'pdf' : 'jpg'}`;
      const file = keepPhoto(f.uri, `${customer?.id ?? 0}-${name}`);
      const old = id === 'extra' ? undefined : d.shots.find((s) => s.shot === id);
      if (old) dropPhoto(old.file);
      set({ shots: [...d.shots.filter((s) => s !== old), { shot: id, file, name, mime: f.mime }] });
    } catch {
      Alert.alert('Fotoğraf kaydedilemedi', 'Telefonda yer açıp tekrar deneyin.');
    }
  };
  const removeShot = (file: string) => {
    dropPhoto(file);
    set({ shots: d.shots.filter((s) => s.file !== file) });
  };

  const clear = () => {
    d.shots.forEach((s) => dropPhoto(s.file));
    removeLocal(key);
  };
  const reset = () =>
    Alert.alert('Kayıt silinsin mi?', 'Bu kazanın bilgileri ve fotoğrafları telefondan silinir.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => {
          clear();
          router.back();
        },
      },
    ]);

  const setDate = (t: string) => {
    const v = maskDate(t);
    setDateText(v);
    const iso = trToIso(v);
    // Yarım tarih taslağa boş yazılır; göndermeden önce denetlenir
    set({ date: iso && iso !== 'invalid' ? iso : '' });
  };

  const policyId = d.policy_id && motor.some((p) => p.id === d.policy_id) ? d.policy_id : motor.length === 1 ? motor[0].id : null;

  const send = async () => {
    const ready = { ...d, policy_id: policyId };
    const b = blocker(ready);
    if (b) return Alert.alert('Eksik bilgi', b);
    setSent(ready.shots.filter((s) => s.docId).length);
    let cur = ready;
    try {
      cur = await uploadShots(
        ready,
        photoUri,
        async (f, title) => ((await uploadDocument(f, 'hasar', title)) as CustomerDocument).id,
        (x) => {
          cur = x;
          put(x);
          setSent(x.shots.filter((s) => s.docId).length);
        },
      );
      const c = await create.mutateAsync(toClaim(cur));
      clear();
      Alert.alert('Kaza bildiriminiz alındı', 'Temsilciniz en kısa sürede sizi arayacak.');
      router.replace({ pathname: '/claims/[id]', params: { id: String(c.id) } });
    } catch (e) {
      put({ ...cur, waiting: true });
      setSent(null);
      const offline = e instanceof ApiError && e.status === 0;
      Alert.alert(
        offline ? 'Şimdi gönderilemedi' : 'Gönderilemedi',
        offline ? 'Bilgiler ve fotoğraflar telefonunuzda duruyor. İnternet gelince ana sayfadaki "Gönderilmemiş kaza kaydı" kartından gönderin.' : `${(e as Error).message}\n\nKaydınız telefonunuzda duruyor.`,
      );
    }
  };

  const step = Math.min(d.step, STEPS.length - 1);
  const go = (n: number) => (busy ? undefined : set({ step: n }));
  const list = shotsFor(d);
  const extras = d.shots.filter((s) => s.shot === 'extra' || !list.some((x) => x.id === s.shot));
  const full = d.shots.length >= MAX_SHOTS;
  const gaps = missing(d);

  return (
    <ProfileScreen title="Kaza asistanı" sub={`Adım ${step + 1} / ${STEPS.length} · ${STEPS[step]}`}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {STEPS.map((t, i) => (
          <Pressable key={t} accessibilityRole="button" accessibilityLabel={`${i + 1}. adım: ${t}`} accessibilityState={{ selected: i === step }} onPress={() => go(i)} hitSlop={{ top: 14, bottom: 14 }} style={[styles.bar, i <= step && { backgroundColor: colors.gold }]} />
        ))}
      </View>

      {d.injured ? <Button label="Yaralı var: 112'yi ara" icon="phone" variant="outlineWarn" onPress={() => void call('112')} /> : null}

      {step === 0 ? (
        <View style={{ gap: 12 }}>
          <Toggle label="Yaralı var mı?" value={d.injured} onChange={(v) => set({ injured: v })} warn />
          <Toggle label="Kazaya karışan başka araç var mı?" value={d.has_other} onChange={(v) => set({ has_other: v })} />
          <View style={styles.card}>
            {SAFETY.map((t, i) => (
              <View key={t} style={{ flexDirection: 'row', gap: 10 }}>
                <T weight="extrabold" size={15} color={colors.goldText}>
                  {i + 1}
                </T>
                <T size={15} style={{ flex: 1, lineHeight: 21 }}>
                  {t}
                </T>
              </View>
            ))}
          </View>
          {!d.injured ? <Button label="112'yi ara" icon="phone" variant="outlineWarn" height={48} onPress={() => void call('112')} /> : null}
          <Button label="Çekici ve yol yardımı" icon="car" variant="sand" height={48} onPress={() => router.push('/emergency')} />
        </View>
      ) : null}

      {step === 1 ? (
        <View style={{ gap: 12 }}>
          {locationAvailable() ? <Button label={d.lat !== null ? 'Konum eklendi · yenile' : 'Konumumu ekle'} icon="mapPin" variant={d.lat !== null ? 'sand' : 'navy'} loading={locating} onPress={() => void locate()} /> : null}
          <Input label="Kaza yeri" value={d.place} onChangeText={(t) => set({ place: t })} placeholder="Cadde, mahalle, ilçe ya da yol kilometresi" maxLength={250} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Input label="Tarih" value={dateText} onChangeText={setDate} keyboardType="number-pad" placeholder="GG.AA.YYYY" maxLength={10} />
            </View>
            <View style={{ width: 110 }}>
              <Input label="Saat" value={d.time} onChangeText={(t) => set({ time: maskTime(t) })} keyboardType="number-pad" placeholder="SS:DD" maxLength={5} />
            </View>
          </View>
        </View>
      ) : null}

      {step === 2 ? (
        <View style={{ gap: 10 }}>
          <T size={13} color={colors.muted}>
            {`${d.shots.length} / ${MAX_SHOTS} fotoğraf. Hepsi şart değil; çekebildiklerinizi ekleyin.`}
          </T>
          {list.map((s) => {
            const have = d.shots.find((x) => x.shot === s.id);
            return (
              <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={`${s.label}${have ? ', eklendi' : ', ekle'}`} disabled={!have && full} onPress={() => setShot(s.id)} style={[styles.shot, have && { borderColor: colors.okText }, !have && full && { opacity: 0.5 }]}>
                <View style={[styles.chip, { backgroundColor: have ? colors.okBg : colors.sand }]}>
                  <Icon name={have ? 'check' : 'camera'} size={20} color={have ? colors.okText : colors.goldText} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T weight="extrabold" size={15}>
                    {s.label}
                  </T>
                  <T size={12} color={colors.muted}>
                    {have ? 'Eklendi · değiştirmek için dokunun' : s.hint}
                  </T>
                </View>
                {have ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`${s.label} fotoğrafını sil`} hitSlop={12} onPress={() => removeShot(have.file)}>
                    <Icon name="trash" size={18} color={colors.warnText} />
                  </Pressable>
                ) : null}
              </Pressable>
            );
          })}
          {extras.map((s, i) => (
            <View key={s.file} style={styles.shot}>
              <Icon name="image" size={18} color={colors.goldText} />
              <T weight="bold" size={14} style={{ flex: 1 }}>
                {`Ek fotoğraf ${i + 1}`}
              </T>
              <Pressable accessibilityRole="button" accessibilityLabel={`Ek fotoğraf ${i + 1} sil`} hitSlop={12} onPress={() => removeShot(s.file)}>
                <Icon name="trash" size={18} color={colors.warnText} />
              </Pressable>
            </View>
          ))}
          <Button label="Başka fotoğraf ekle" icon="plusCircle" variant="sand" height={46} disabled={full} onPress={() => setShot('extra')} />
        </View>
      ) : null}

      {step === 3 ? (
        d.has_other ? (
          <View style={{ gap: 12 }}>
            <T size={13} color={colors.muted} style={{ lineHeight: 19 }}>
              Ehliyet, ruhsat ve poliçenin fotoğrafını çektiyseniz yalnız plaka ve telefon yeterli.
            </T>
            <Input label="Karşı aracın plakası" value={d.other.plate} onChangeText={(t) => setOther({ plate: t })} autoCapitalize="characters" placeholder="34 ABC 123" maxLength={15} />
            <Input label="Sürücünün telefonu" value={d.other.phone} onChangeText={(t) => setOther({ phone: t })} keyboardType="phone-pad" placeholder="0532 111 22 33" maxLength={20} />
            <Input label="Sürücünün adı soyadı" value={d.other.name} onChangeText={(t) => setOther({ name: t })} autoCapitalize="words" maxLength={80} />
            <Input label="Sigorta şirketi" value={d.other.insurer} onChangeText={(t) => setOther({ insurer: t })} autoCapitalize="words" maxLength={60} />
            <Input label="Trafik poliçe numarası" value={d.other.policy_no} onChangeText={(t) => setOther({ policy_no: t })} autoCapitalize="characters" maxLength={40} />
          </View>
        ) : (
          <T size={14} color={colors.muted} style={{ lineHeight: 21 }}>
            Başka araç yok dediniz; bu adımı geçebilirsiniz. Çarptığınız duvar, direk ya da araç birine aitse ilk adımdan değiştirin.
          </T>
        )
      ) : null}

      {step === 4 ? (
        <View style={{ gap: 12 }}>
          <T weight="bold" size={13} color={colors.muted}>
            Tutanak
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup">
            {REPORTS.map((r) => {
              const on = d.report === r.id;
              return (
                <Pressable key={r.id} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => set({ report: r.id })} style={[styles.choice, on && styles.choiceOn]}>
                  <T weight="bold" size={14} color={on ? '#FFFFFF' : colors.text}>
                    {r.label}
                  </T>
                </Pressable>
              );
            })}
          </View>
          <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push({ pathname: '/guides/[slug]', params: { slug: 'tutanak' } })}>
            <T weight="bold" size={13} color={colors.goldText}>
              Anlaşmalı tutanak nasıl doldurulur?
            </T>
          </Pressable>
          <Input label="Ne oldu?" value={d.story} onChangeText={(t) => set({ story: t })} multiline placeholder="Örn. Kırmızı ışıkta beklerken arkadan çarptı." maxLength={2000} />
        </View>
      ) : null}

      {step === 5 ? (
        <View style={{ gap: 12 }}>
          <T weight="bold" size={13} color={colors.muted}>
            Poliçe
          </T>
          {motor.map((p) => {
            const on = p.id === policyId;
            return (
              <Pressable key={p.id} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => set({ policy_id: p.id })} style={[styles.shot, on && styles.choiceOn]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T weight="extrabold" size={15} color={on ? '#FFFFFF' : colors.text}>
                    {p.type} · {p.company}
                  </T>
                  <T size={12} color={on ? colors.onNavyMuted : colors.muted}>
                    {p.subject}
                  </T>
                </View>
                {on ? <Icon name="check" size={20} color={colors.gold} /> : null}
              </Pressable>
            );
          })}
          {!motor.length ? (
            <View style={{ gap: 8 }}>
              <T size={14} color={colors.muted} style={{ lineHeight: 20 }}>
                {policies.isLoading ? 'Poliçeleriniz yükleniyor…' : policies.error ? 'Poliçeler için internet gerekiyor. Kaydınız telefonda duruyor; bağlantı gelince buradan gönderin.' : 'Yürürlükte kasko ya da trafik poliçeniz görünmüyor. Temsilcinizi arayın.'}
              </T>
              {policies.error ? <Button label="Tekrar dene" variant="sand" height={44} onPress={() => void policies.refetch()} /> : null}
            </View>
          ) : null}
          <View style={[styles.card, { backgroundColor: gaps.length ? colors.warnBg : colors.okBg }]}>
            <T weight="extrabold" size={14} color={gaps.length ? colors.warnText : colors.okText}>
              {gaps.length ? 'Ekleyebilirseniz iyi olur' : `Dosyanız tamam · ${d.shots.length} fotoğraf`}
            </T>
            {gaps.map((g) => (
              <T key={g} size={13} color={colors.warnText}>
                {`• ${g}`}
              </T>
            ))}
            {gaps.length ? (
              <T size={12} color={colors.warnText}>
                Eksikle de gönderebilirsiniz; fotoğrafı sonradan hasar dosyasına eklersiniz.
              </T>
            ) : null}
          </View>
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
        {step > 0 ? <Button label="Geri" variant="sand" onPress={() => go(step - 1)} style={{ flex: 1 }} disabled={busy} /> : null}
        {step < STEPS.length - 1 ? (
          <Button label="Devam" onPress={() => go(step + 1)} style={{ flex: 2 }} />
        ) : (
          <Button label={busy && d.shots.length ? `Gönderiliyor ${sent} / ${d.shots.length}` : 'Temsilcime gönder'} icon="send" iconColor={colors.gold} onPress={() => void send()} disabled={busy || !motor.length} style={{ flex: 2 }} />
        )}
      </View>
      <T size={12} color={colors.muted} style={{ textAlign: 'center', lineHeight: 18 }}>
        Yazdıklarınız telefona kaydediliyor. İnternetsiz doldurup sonra gönderebilirsiniz.
      </T>
      <Pressable accessibilityRole="button" onPress={reset} disabled={busy} hitSlop={8} style={{ alignSelf: 'center', padding: 8 }}>
        <T weight="bold" size={13} color={colors.warnText}>
          Bu kaydı sil
        </T>
      </Pressable>

      {shot ? <DocumentSheet visible fixedType="hasar" title={list.find((s) => s.id === shot)?.label ?? 'Ek fotoğraf'} onClose={() => setShot(null)} onPicked={(f) => addShot(shot, f)} /> : null}
    </ProfileScreen>
  );
}

const styles = StyleSheet.create({
  bar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.track },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, gap: 10 },
  toggle: { backgroundColor: colors.card, borderRadius: 16, paddingHorizontal: 16, minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12 },
  shot: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.sandBorder, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 },
  chip: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  choice: { height: 44, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, justifyContent: 'center' },
  choiceOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  input: { minHeight: 50, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: 14, fontFamily: fonts.medium, fontSize: 16, color: colors.text },
});
