/**
 * Kaza asistanı — kaza yerinden sigorta şirketinin aranmasına kadar yönlendiren sihirbaz:
 * yaralı / başka araç sorusu, güvenlik, fotoğraf ve video, tutanak, karşı taraf, araç yürüyor mu, şirketi ara.
 * Hasar ihbarı ŞİRKETE yapılır; temsilciye iletmek (claims ucu) isteğe bağlı son adımdır.
 * Her değişiklik telefona yazılır: internet yoksa ya da uygulama kapanırsa kaldığı yerden sürer.
 */
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';

import { ApiError, uploadDocument } from '../api/client';
import { useCreateClaim, useHome } from '../api/hooks';
import type { CustomerDocument, LocalFile } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Emergency, Field, InsurerCard, Note, Todos, YesNo, type Todo } from '../components/AccidentParts';
import { DocumentSheet } from '../components/DocumentSheet';
import { Icon } from '../components/Icon';
import { ProfileScreen, isoToTr, trToIso } from '../components/profile';
import { ProvidersSheet } from '../components/ProvidersSheet';
import { Button, Row, T } from '../components/ui';
import { colors } from '../theme';
import { MAX_SHOTS, answer, answered, blocker, canAgree, clock, missing, openDraft, shotsFor, stepsFor, toClaim, uploadShots, type AccidentDraft, type Shot, type ShotId, type StepId } from '../utils/accident';
import { callRep, dial } from '../utils/contact';
import { isKasko, mergeLines, platesOf, type InsurerLine } from '../utils/insurerLines';
import { dropPhoto, keepPhoto, photoUri, readLocal, removeLocal, writeLocal } from '../utils/localStore';
import { currentSpot, locationAvailable } from '../utils/location';
import { useInsurerLines } from '../utils/useInsurerLines';

const REPORTS: { id: NonNullable<AccidentDraft['report']>; label: string }[] = [
  { id: 'agreed', label: 'Anlaşmalı tutanak' },
  { id: 'police', label: 'Polis / jandarma' },
  { id: 'none', label: 'Tutanak yok' },
];
const SAFE_INJURED: Todo[] = [
  { id: 'i-112', text: "112'yi arayın, yerinizi ve yaralı sayısını söyleyin." },
  { id: 'i-move', text: 'Yaralıyı zorunlu olmadıkça yerinden oynatmayın.' },
  { id: 'i-self', text: 'Kendinizi ve yolcuları yolun dışında güvenli bir yere alın.' },
  { id: 'i-warn', text: 'Dörtlüleri yakın, üçgeni aracın gerisine koyun.' },
];
const SAFE: Todo[] = [
  { id: 's-self', text: 'Kendinizi ve yolcuları yolun dışında güvenli bir yere alın.' },
  { id: 's-warn', text: 'Dörtlüleri yakın, reflektörlü yeleği giyin.' },
  { id: 's-tri', text: 'Üçgeni aracın gerisine koyun; başka araçlar da kazaya karışmasın.' },
];
const AGREE: Todo[] = [
  { id: 'r-fill', text: 'Anlaşmalı Kaza Tespit Tutanağı\'nı karşı tarafla birlikte doldurun.' },
  { id: 'r-two', text: 'İki nüsha düzenleyin. İkisi de iki tarafça ıslak imzalı olsun.' },
  { id: 'r-keep', text: 'Bir nüsha sizde, bir nüsha karşı tarafta kalsın.' },
];

const maskDate = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('.');
};
const maskTime = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 4);
  return d.length <= 2 ? d : `${d.slice(0, 2)}:${d.slice(2)}`;
};

function heading(at: StepId, d: AccidentDraft): [string, string] {
  switch (at) {
    case 'start':
      return ['Geçmiş olsun', 'Birkaç kısa soruyla başlayalım. Ne yapacağınızı sırayla göstereceğiz.'];
    case 'safety':
      return d.injured ? ['Önce yaralılar', 'Sigorta işlemleri bekleyebilir.'] : ['Önce güvenliğiniz', 'Yaptıkça işaretleyin.'];
    case 'photos':
      return ['Fotoğraf ve video çekin', d.injured ? 'Çekebilecek durumdaysanız. Yaralıya yardım her şeyden önce gelir.' : 'Araçları oynatmadan önce, kaza yerini geniş açıdan görecek şekilde.'];
    case 'report':
      return canAgree(d) ? ['Tutanağı doldurun', 'İki taraf anlaşıyorsa polis beklemeniz gerekmez.'] : ['Tutanak', d.injured ? 'Yaralanmalı kazada tutanağı polis ya da jandarma düzenler.' : 'Tek araçlı kazada anlaşmalı tutanak düzenlenmez.'];
    case 'other':
      return ['Bilgileri karşılıklı alın', 'Ruhsat, ehliyet ve trafik sigortası. Fotoğrafını çekmeniz yeterli.'];
    case 'car':
      return ['Aracınızın durumu', 'Servise mi gideceksiniz, çekici mi gerekiyor?'];
    case 'call':
      return ['Sigorta şirketinizi arayın', 'Hasar ihbarını poliçenizin olduğu şirkete yaparsınız.'];
  }
}

export default function KazaAsistaniScreen() {
  const { customer } = useAuth();
  const key = `kaza-${customer?.id ?? 0}`;
  const home = useHome();
  const { lines: allLines, loading, failed, retry } = useInsurerLines();
  const create = useCreateClaim();
  const [d, setD] = useState<AccidentDraft>(() => openDraft(readLocal<unknown>(key)));
  const [dateText, setDateText] = useState(() => isoToTr(d.date));
  const [shot, setShot] = useState<ShotId | null>(null);
  const [services, setServices] = useState<InsurerLine | null>(null);
  const [locating, setLocating] = useState(false);
  const [sent, setSent] = useState<number | null>(null);
  const busy = sent !== null;

  // Güncel taslağın üzerine yazar: konum beklenirken yazılan metin kaybolmaz
  const update = (f: (cur: AccidentDraft) => AccidentDraft) =>
    setD((cur) => {
      const next = f(cur);
      writeLocal(key, next);
      return next;
    });
  const set = (p: Partial<AccidentDraft>) => update((cur) => ({ ...cur, ...p }));
  const setOther = (p: Partial<AccidentDraft['other']>) => update((cur) => ({ ...cur, other: { ...cur.other, ...p } }));
  const toggle = (id: string) => update((cur) => ({ ...cur, done: cur.done.includes(id) ? cur.done.filter((x) => x !== id) : [...cur.done, id] }));

  const plates = platesOf(allLines);
  const plate = d.plate && plates.includes(d.plate) ? d.plate : plates.length === 1 ? plates[0] : null;
  const lines = plate ? allLines.filter((l) => l.plate === plate) : allLines;
  const kasko = lines.find(isKasko);
  const cards = mergeLines(lines);
  const policyId = lines.some((l) => l.policy_id === d.policy_id) ? d.policy_id : (lines[0]?.policy_id ?? null);

  const steps = stepsFor(d);
  const at: StepId = !answered(d) ? 'start' : steps.includes(d.at) ? d.at : 'report';
  const index = steps.indexOf(at);
  const go = (n: number) => {
    if (!busy && (n === 0 || answered(d))) set({ at: steps[Math.max(0, Math.min(n, steps.length - 1))] });
  };

  const locate = async () => {
    setLocating(true);
    const s = await currentSpot(true);
    setLocating(false);
    if (!s) return Alert.alert('Konum alınamadı', 'Konum izni verilmemiş ya da konum kapalı. Kaza yerini yazarak devam edebilirsiniz.');
    update((cur) => ({ ...cur, lat: s.lat, lng: s.lng, place: cur.place.trim() ? cur.place : (s.address ?? '') }));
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
    // Yarım tarih taslağa boş yazılır; iletmeden önce denetlenir
    set({ date: iso && iso !== 'invalid' ? iso : '' });
  };

  const callInsurer = (l: InsurerLine) => {
    if (!l.phone) return;
    update((cur) => ({ ...cur, policy_id: l.policy_id, calls: [...cur.calls.filter((c) => c.policy_id !== l.policy_id), { policy_id: l.policy_id, company: l.company, time: clock(new Date()) }] }));
    void dial(l.phone);
  };
  const calledAt = (l: InsurerLine) => d.calls.find((c) => c.policy_id === l.policy_id)?.time;

  const openServices = (l: InsurerLine) => {
    const url = l.services?.url;
    if (l.services?.source === 'list') setServices(l);
    else if (url) void WebBrowser.openBrowserAsync(url, { controlsColor: colors.navy, toolbarColor: colors.ivory }).catch(() => Linking.openURL(url));
  };

  const deliver = async () => {
    const ready = { ...d, policy_id: policyId };
    setSent(ready.shots.filter((s) => s.docId).length);
    let cur = ready;
    try {
      cur = await uploadShots(
        ready,
        photoUri,
        async (f, title) => ((await uploadDocument(f, 'hasar', title)) as CustomerDocument).id,
        (x) => {
          cur = x;
          update(() => x);
          setSent(x.shots.filter((s) => s.docId).length);
        },
      );
      const c = await create.mutateAsync(toClaim(cur));
      clear();
      Alert.alert('Temsilcinize iletildi', cur.calls.length ? 'Temsilciniz de dosyanızı takip edecek.' : 'Hasar ihbarı için sigorta şirketinizi aramayı unutmayın.');
      router.replace({ pathname: '/claims/[id]', params: { id: String(c.id) } });
    } catch (e) {
      update(() => ({ ...cur, waiting: true }));
      setSent(null);
      const offline = e instanceof ApiError && e.status === 0;
      Alert.alert(
        offline ? 'Şimdi iletilemedi' : 'İletilemedi',
        offline ? 'Bilgiler ve fotoğraflar telefonunuzda duruyor. İnternet gelince ana sayfadaki "Gönderilmemiş kaza kaydı" kartından iletin.' : `${(e as Error).message}\n\nKaydınız telefonunuzda duruyor.`,
      );
    }
  };

  const send = () => {
    const b = blocker({ ...d, policy_id: policyId });
    if (b) return Alert.alert('Eksik bilgi', b);
    if (d.calls.length || d.file_no.trim() || !lines.some((l) => l.phone)) return void deliver();
    Alert.alert('Sigorta şirketinizi aradınız mı?', 'Temsilcinize iletmek hasar ihbarının yerine geçmez. İhbarı sigorta şirketinize yapmanız gerekir.', [
      { text: 'Önce arayacağım', style: 'cancel' },
      { text: 'Aradım, ilet', onPress: () => void deliver() },
    ]);
  };

  const full = d.shots.length >= MAX_SHOTS;
  const shotRow = (s: Shot) => {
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
            {have ? 'Eklendi, değiştirmek için dokunun' : s.hint}
          </T>
        </View>
        {have ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`${s.label} fotoğrafını sil`} hitSlop={12} onPress={() => removeShot(have.file)}>
            <Icon name="trash" size={18} color={colors.warnText} />
          </Pressable>
        ) : null}
      </Pressable>
    );
  };
  const choice = (id: string, label: string, on: boolean, onPress: () => void) => (
    <Pressable key={id} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={onPress} style={[styles.choice, on && styles.choiceOn]}>
      <T weight="bold" size={14} color={on ? '#FFFFFF' : colors.text}>
        {label}
      </T>
    </Pressable>
  );
  const placeFields = (
    <>
      {locationAvailable() ? <Button label={d.lat !== null ? 'Konum eklendi, yenile' : 'Konumumu ekle'} icon="mapPin" variant="sand" height={48} loading={locating} onPress={() => void locate()} /> : null}
      <Field label="Kaza yeri" value={d.place} onChangeText={(t) => set({ place: t })} placeholder="Cadde, mahalle, ilçe ya da yol kilometresi" maxLength={250} />
    </>
  );
  // Poliçe listesi hiç alınamadıysa (ilk açılış internetsizse) müşteri çıkmaza düşmesin
  const noLines = loading ? (
    <Note icon="clock" text="Poliçeleriniz yükleniyor…" />
  ) : (
    <Note icon="warning" tone="warn" text={failed ? 'Şirketinizin hattını göstermek için internet gerekiyor. Numara poliçenizin üzerinde de yazar.' : 'Yürürlükte kasko ya da trafik poliçeniz görünmüyor. Temsilcinizi arayın.'}>
      <Button label={failed ? 'Tekrar dene' : 'Temsilcimi ara'} icon={failed ? 'refresh' : 'phone'} variant="sand" height={46} onPress={() => (failed ? retry() : void callRep(home.data?.representative))} />
    </Note>
  );

  const [title, lead] = heading(at, d);
  const extras = d.shots.filter((s) => s.shot === 'extra' || !shotsFor(d).some((x) => x.id === s.shot));
  const gaps = missing(d);
  const told = lines.find((l) => l.policy_id === policyId);

  return (
    <>
      {/* key: adım değişince ekran başa döner */}
      <ProfileScreen key={at} title={title} sub={lead}>
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {steps.map((s, i) => (
              <Pressable key={s} accessibilityRole="button" accessibilityLabel={`${i + 1}. adım: ${heading(s, d)[0]}`} accessibilityState={{ selected: i === index }} onPress={() => go(i)} hitSlop={{ top: 14, bottom: 14 }} style={[styles.bar, i <= index && { backgroundColor: colors.gold }]} />
            ))}
          </View>
          <T weight="bold" size={12} color={colors.muted}>
            {answered(d) ? `Kaza asistanı, adım ${index + 1} / ${steps.length}` : 'Kaza asistanı'}
          </T>
        </View>

        {d.injured && at === 'safety' ? <Emergency onPress={() => void dial('112')} /> : null}
        {d.injured && at !== 'start' && at !== 'safety' ? <Button label="Yaralı var: 112'yi ara" icon="phone" variant="outlineWarn" height={48} onPress={() => void dial('112')} /> : null}

        {at === 'start' ? (
          <View style={{ gap: 12 }}>
            <YesNo question="Kazaya karışan araçlarda yaralı var mı?" hint="Kendi aracınızda ya da karşı araçta." value={d.injured} onChange={(v) => update((cur) => answer(cur, { injured: v }))} alarm />
            {d.injured ? <Emergency onPress={() => void dial('112')} /> : null}
            <YesNo question="Kazaya karışan başka araç var mı?" value={d.has_other} onChange={(v) => update((cur) => answer(cur, { has_other: v }))} />
            {plates.length > 1 ? (
              <View style={styles.card} accessibilityRole="radiogroup" accessibilityLabel="Hangi aracınızla?">
                <T weight="extrabold" size={17}>
                  Hangi aracınızla?
                </T>
                <View style={styles.wrap}>{plates.map((p) => choice(p, p, p === plate, () => set({ plate: p, policy_id: null })))}</View>
              </View>
            ) : null}
          </View>
        ) : null}

        {at === 'safety' ? (
          <View style={{ gap: 12 }}>
            <Todos items={d.injured ? SAFE_INJURED : SAFE} done={d.done} onToggle={toggle} />
            <View style={styles.card}>
              <View style={{ gap: 3 }}>
                <T weight="extrabold" size={15}>
                  Neredesiniz?
                </T>
                <T size={13} color={colors.muted} style={{ lineHeight: 19 }}>
                  {d.injured ? "112'ye ve sigorta şirketinize yerinizi söylerken buradan okuyun." : 'Sigorta şirketiniz yerinizi soracak. Şimdi ekleyin, sonra buradan okuyun.'}
                </T>
              </View>
              {placeFields}
            </View>
            {!d.injured ? (
              <Note icon="shieldAlert" tone="warn" text="Alkol şüphesi, kaçan araç ya da anlaşmazlık varsa 112'yi arayıp polis isteyin.">
                <Button label="112'yi ara" icon="phone" variant="outlineWarn" height={46} onPress={() => void dial('112')} />
              </Note>
            ) : null}
          </View>
        ) : null}

        {at === 'photos' ? (
          <View style={{ gap: 10 }}>
            <Note icon="camera" title="Bir de kısa video" text="Telefonunuzun kamerasıyla kaza yerinin çevresini gösteren bir video çekin. Videoyu silmeyin; sigorta şirketiniz isteyebilir." />
            {shotsFor(d, 'photos').map(shotRow)}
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
            <T size={12} color={colors.muted} style={{ textAlign: 'center' }}>
              {`${d.shots.length} / ${MAX_SHOTS} fotoğraf. Hepsi şart değil.`}
            </T>
            {d.injured ? (
              <Note icon="warning" tone="warn" title="Araçları oynatmayın" text="Yaralı olan kazada, polis gelip izin vermeden araçların yerini değiştirmeyin." />
            ) : (
              <Note icon="car" tone="ok" title="Çekimler bitti mi?" text={d.has_other ? 'Artık araçları güvenli bir yere alabilirsiniz.' : 'Artık aracınızı güvenli bir yere alabilirsiniz.'} />
            )}
          </View>
        ) : null}

        {at === 'report' ? (
          <View style={{ gap: 12 }}>
            {canAgree(d) ? (
              <>
                <Todos items={AGREE} done={d.done} onToggle={toggle} />
                <Button label="Tutanak nasıl doldurulur?" icon="book" variant="sand" height={46} onPress={() => router.push({ pathname: '/guides/[slug]', params: { slug: 'tutanak' } })} />
                <Note icon="shieldAlert" tone="warn" text="Alkol şüphesi, ehliyetsiz sürücü ya da anlaşmazlık varsa anlaşmalı tutanak yetmez; polis ya da jandarma çağırın." />
              </>
            ) : d.injured ? (
              <Note icon="shieldAlert" text="Polis ya da jandarma gelene kadar kaza yerinden ayrılmayın. Tutanağın bir örneğini nereden alacağınızı sorun." />
            ) : (
              <Note icon="help" text="Polis tutanağı gerekip gerekmediğini birazdan arayacağınız sigorta şirketinize sorun. Bariyer, direk, duvar gibi başkasına ait bir yere zarar verdiyseniz polis çağırın." />
            )}
            <T weight="bold" size={13} color={colors.muted}>
              Hangi tutanak düzenlendi?
            </T>
            <View style={styles.wrap} accessibilityRole="radiogroup">
              {REPORTS.filter((r) => r.id !== 'agreed' || canAgree(d)).map((r) => choice(r.id, r.label, d.report === r.id, () => set({ report: r.id })))}
            </View>
            {d.report !== 'none' ? shotsFor(d, 'report').map(shotRow) : null}
          </View>
        ) : null}

        {at === 'other' ? (
          <View style={{ gap: 12 }}>
            <View style={{ gap: 10 }}>{shotsFor(d, 'other').map(shotRow)}</View>
            <Note icon="idcard" text="Siz de kendi ruhsat, ehliyet ve sigorta bilgilerinizi karşı tarafa verin." />
            <Field label="Karşı aracın plakası" value={d.other.plate} onChangeText={(t) => setOther({ plate: t })} autoCapitalize="characters" placeholder="34 ABC 123" maxLength={15} />
            <Field label="Sürücünün telefonu" value={d.other.phone} onChangeText={(t) => setOther({ phone: t })} keyboardType="phone-pad" placeholder="0532 111 22 33" maxLength={20} />
            <Field label="Sürücünün adı soyadı" value={d.other.name} onChangeText={(t) => setOther({ name: t })} autoCapitalize="words" maxLength={80} />
            <Field label="Trafik sigortası şirketi" value={d.other.insurer} onChangeText={(t) => setOther({ insurer: t })} autoCapitalize="words" maxLength={60} />
            <Field label="Trafik poliçe numarası" value={d.other.policy_no} onChangeText={(t) => setOther({ policy_no: t })} autoCapitalize="characters" maxLength={40} />
          </View>
        ) : null}

        {at === 'car' ? (
          <View style={{ gap: 12 }}>
            <YesNo question="Aracınız yürüyor mu?" hint="Sıvı kaçağı, sürten lastik ya da yanmayan far varsa Hayır deyin." value={d.drivable} onChange={(v) => set({ drivable: v })} />
            {d.drivable === true ? (
              <Note icon="wrench" tone="ok" title="Yolunuza devam edebilirsiniz" text="En kısa sürede anlaşmalı bir servise gidip hasar dosyanızı açtırın.">
                {lines.filter((l, i) => l.services && lines.findIndex((x) => x.services && x.company === l.company) === i).map((l) => (
                  <Button key={l.policy_id} label={`${l.company} anlaşmalı servisleri`} icon="wrench" variant="sand" height={48} onPress={() => openServices(l)} />
                ))}
              </Note>
            ) : null}
            {d.drivable === false ? (
              <>
                <Note
                  icon="car"
                  title={kasko ? 'Çekici isteyebilirsiniz' : 'Çekici için şirketinize sorun'}
                  text={kasko ? 'Kasko poliçenizin çekici hizmetinden yararlanın. Şirketinizi arayın, bulunduğunuz yeri söyleyin.' : 'Yürürlükte kasko poliçeniz görünmüyor. Trafik poliçenizde yol yardımı varsa şirketiniz çekici gönderebilir.'}
                />
                {kasko ? <InsurerCard line={kasko} action="Çekici iste" calledAt={calledAt(kasko)} onCall={() => callInsurer(kasko)} /> : cards.length ? cards.map((l) => <InsurerCard key={l.policy_id} line={l} action="Ara" calledAt={calledAt(l)} onCall={() => callInsurer(l)} />) : noLines}
              </>
            ) : null}
          </View>
        ) : null}

        {at === 'call' ? (
          <View style={{ gap: 12 }}>
            <Note icon="shieldAlert" title="İhbar bize değil, şirketinize yapılır" text="Anadolu Birlik Sigorta acentenizdir. Hasar dosyasını poliçenizi düzenleyen sigorta şirketi açar." />
            {cards.length ? cards.map((l) => <InsurerCard key={l.policy_id} line={l} action="Ara" calledAt={calledAt(l)} onCall={() => callInsurer(l)} />) : noLines}
            {kasko && cards.length > 1 ? (
              <T size={13} color={colors.muted} style={{ lineHeight: 19 }}>
                Kendi aracınızın hasarı için kasko şirketinizi arayın.
              </T>
            ) : null}
            {!kasko && lines.length && d.has_other ? (
              <Note icon="help" text="Kaskonuz yoksa aracınızın hasarı, kusurlu olan karşı tarafın trafik sigortasından istenir. Karşı tarafın sigorta şirketini de arayın." />
            ) : null}

            <View style={[styles.card, { gap: 0, paddingVertical: 6 }]}>
              <T weight="extrabold" size={15} style={{ paddingTop: 10, paddingBottom: 4 }}>
                Telefonda sorulacaklar
              </T>
              <Row label="Plakanız" value={told?.plate || '—'} />
              <Row label="Poliçe no" value={told?.policy_number ?? '—'} />
              <Row label="Kaza zamanı" value={[d.date ? isoToTr(d.date) : '', d.time].filter(Boolean).join(' ') || '—'} />
              <Row label="Kaza yeri" value={d.place.trim() || (d.lat !== null ? 'Konum eklendi' : 'Yazılmadı')} last={!d.has_other} />
              {d.has_other ? <Row label="Karşı araç" value={d.other.plate.trim().toLocaleUpperCase('tr-TR') || 'Yazılmadı'} last /> : null}
            </View>
            <Field label="Şirketin verdiği hasar dosya numarası" value={d.file_no} onChangeText={(t) => set({ file_no: t })} autoCapitalize="characters" placeholder="Telefonda sorun, buraya yazın" maxLength={40} />

            <View style={[styles.card, { marginTop: 8 }]}>
              <View style={{ gap: 4 }}>
                <T weight="extrabold" size={16}>
                  Temsilciniz de takip etsin
                </T>
                <T size={13} color={colors.muted} style={{ lineHeight: 19 }}>
                  İsterseniz bilgileri ve fotoğrafları temsilcinize iletin. Bu, şirketinize yaptığınız ihbarın yerine geçmez.
                </T>
              </View>
              {lines.length > 1 ? <View style={styles.wrap}>{lines.map((l) => choice(String(l.policy_id), l.plate && plates.length > 1 && !plate ? `${l.type} ${l.plate}` : l.type, l.policy_id === policyId, () => set({ policy_id: l.policy_id })))}</View> : null}
              {placeFields}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Field label="Tarih" value={dateText} onChangeText={setDate} keyboardType="number-pad" placeholder="GG.AA.YYYY" maxLength={10} />
                </View>
                <View style={{ width: 110 }}>
                  <Field label="Saat" value={d.time} onChangeText={(t) => set({ time: maskTime(t) })} keyboardType="number-pad" placeholder="SS:DD" maxLength={5} />
                </View>
              </View>
              <Field label="Ne oldu?" value={d.story} onChangeText={(t) => set({ story: t })} multiline placeholder="Örn. Kırmızı ışıkta beklerken arkadan çarptı." maxLength={2000} />
              {gaps.length ? (
                <T size={13} color={colors.muted} style={{ lineHeight: 19 }}>
                  {`Eklemedikleriniz: ${gaps.join(', ')}. Böyle de iletebilirsiniz.`}
                </T>
              ) : null}
              <Button label={busy ? (d.shots.length ? `İletiliyor ${sent} / ${d.shots.length}` : 'İletiliyor') : 'Temsilcime ilet'} icon="send" variant="sand" onPress={send} disabled={busy || !lines.length} />
            </View>
          </View>
        ) : null}

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
          {index > 0 ? <Button label="Geri" variant="sand" onPress={() => go(index - 1)} style={{ flex: 1 }} disabled={busy} /> : null}
          {index < steps.length - 1 ? <Button label={!answered(d) ? 'İki soruyu yanıtlayın' : steps[index + 1] === 'call' ? 'Şirketimi arayacağım' : 'Devam'} onPress={() => go(index + 1)} style={{ flex: 2 }} disabled={!answered(d)} /> : null}
        </View>
        <T size={12} color={colors.muted} style={{ textAlign: 'center', lineHeight: 18 }}>
          Yazdıklarınız telefonunuza kaydediliyor. İnternet olmadan da doldurabilirsiniz.
        </T>
        <Pressable accessibilityRole="button" onPress={reset} disabled={busy} hitSlop={8} style={{ alignSelf: 'center', padding: 8 }}>
          <T weight="bold" size={13} color={colors.warnText}>
            Bu kaydı sil
          </T>
        </Pressable>
      </ProfileScreen>

      {shot ? <DocumentSheet visible fixedType="hasar" title={shotsFor(d).find((s) => s.id === shot)?.label ?? 'Ek fotoğraf'} note="Fotoğraf telefonunuzda durur; yalnız siz iletirseniz temsilcinize gider." onClose={() => setShot(null)} onPicked={(f) => addShot(shot, f)} /> : null}
      {services ? <ProvidersSheet visible onClose={() => setServices(null)} policyId={services.policy_id} kind="service" subtitle={services.company} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  bar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.track },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, gap: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  shot: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.sandBorder, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 },
  chip: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  choice: { minHeight: 46, paddingHorizontal: 16, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, justifyContent: 'center' },
  choiceOn: { backgroundColor: colors.navy, borderColor: colors.navy },
});
