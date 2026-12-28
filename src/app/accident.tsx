/**
 * Kaza asistanı — kaza yerinde ne yapılacağını sırayla gösterir ve müşteriyi poliçesinin
 * SİGORTA ŞİRKETİNE yönlendirir. Yalnız yönlendirir: form, fotoğraf yükleme ve CRM'e kayıt yoktur
 * (karar: 28.12.2026). Kaza tutanağı ayrı ekranda PDF olur (accident-report).
 * İşaretler telefonda durur: internet yoksa ya da uygulama kapanırsa kaldığı yerden sürer.
 */
import { File } from 'expo-file-system';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';

import { Emergency, InsurerCard, Note, Todos, YesNo, type Todo } from '../components/AccidentParts';
import { ProfileScreen, isoToTr } from '../components/profile';
import { ProvidersSheet } from '../components/ProvidersSheet';
import { Button, Row, T } from '../components/ui';
import { colors } from '../theme';
import { answered, canAgree, clock, stepsFor, type AccidentDraft, type StepId } from '../utils/accident';
import { dial } from '../utils/contact';
import { isKasko, mergeLines, platesOf, type InsurerLine } from '../utils/insurerLines';
import { photoUri } from '../utils/localStore';
import { currentSpot, locationAvailable } from '../utils/location';
import { mimeFor, openLocalFile } from '../utils/openFile';
import { useAccidentDraft } from '../utils/useAccidentDraft';
import { useInsurerLines } from '../utils/useInsurerLines';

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
const photoTodos = (two: boolean): Todo[] => [
  { id: 'p-wide', text: 'Kaza yerini uzaktan, geniş açıdan çekin.' },
  { id: 'p-video', text: 'Çevreyi dolaşarak kısa bir video çekin.' },
  { id: 'p-plate', text: two ? 'İki aracı da plakaları okunacak şekilde çekin.' : 'Aracınızı plakası okunacak şekilde çekin.' },
  { id: 'p-damage', text: 'Hasarlı yerleri yakından çekin.' },
  { id: 'p-road', text: 'Yolu, tabelaları ve varsa fren izlerini çekin.' },
];
const AGREE: Todo[] = [
  { id: 'r-fill', text: 'Tutanağı karşı tarafla birlikte doldurun.' },
  { id: 'r-two', text: 'İki nüsha düzenleyin. İkisini de iki taraf ıslak imzalasın.' },
  { id: 'r-keep', text: 'Bir nüsha sizde, bir nüsha karşı tarafta kalsın.' },
];
const OTHER: Todo[] = [
  { id: 'o-reg', text: 'Karşı aracın ruhsatı' },
  { id: 'o-lic', text: 'Karşı sürücünün ehliyeti' },
  { id: 'o-pol', text: 'Karşı aracın trafik sigortası: şirket ve poliçe numarası' },
  { id: 'o-tel', text: 'Karşı sürücünün telefon numarası' },
];
const CALL: Todo[] = [
  { id: 'c-no', text: 'Hasar dosya numaranızı sorun ve not alın.' },
  { id: 'c-shop', text: 'Size yakın anlaşmalı servisleri sorun.' },
  { id: 'c-doc', text: 'Tutanağı ve fotoğrafları nereye göndereceğinizi sorun.' },
];

function heading(at: StepId, d: AccidentDraft): [string, string] {
  switch (at) {
    case 'start':
      return ['Geçmiş olsun', 'İki kısa soruyla başlayalım. Ne yapacağınızı sırayla göstereceğiz.'];
    case 'safety':
      return d.injured ? ['Önce yaralılar', 'Sigorta işlemleri bekleyebilir.'] : ['Önce güvenliğiniz', 'Yaptıkça işaretleyin.'];
    case 'photos':
      return ['Fotoğraf ve video çekin', d.injured ? 'Çekebilecek durumdaysanız, telefonunuzun kamerasıyla.' : 'Araçları oynatmadan önce, telefonunuzun kamerasıyla.'];
    case 'report':
      return canAgree(d) ? ['Tutanağı doldurun', 'İki taraf anlaşıyorsa polis beklemeniz gerekmez.'] : ['Tutanak', d.injured ? 'Yaralanmalı kazada tutanağı polis ya da jandarma düzenler.' : 'Tek araçlı kazada anlaşmalı tutanak düzenlenmez.'];
    case 'other':
      return ['Bilgileri karşılıklı alın', 'Telefonunuzla fotoğrafını çekmeniz yeterli.'];
    case 'car':
      return ['Aracınızın durumu', 'Servise mi gideceksiniz, çekici mi gerekiyor?'];
    case 'call':
      return ['Sigorta şirketinizi arayın', 'Hasar ihbarını poliçenizin olduğu şirkete yaparsınız.'];
  }
}

export default function KazaAsistaniScreen() {
  const { lines: allLines, loading, failed, retry } = useInsurerLines();
  const { d, update, set, clear } = useAccidentDraft();
  const [services, setServices] = useState<InsurerLine | null>(null);
  const [locating, setLocating] = useState(false);

  const toggle = (id: string) => update((cur) => ({ ...cur, done: cur.done.includes(id) ? cur.done.filter((x) => x !== id) : [...cur.done, id] }));
  const todos = (items: Todo[]) => <Todos items={items} done={d.done} onToggle={toggle} />;

  const plates = platesOf(allLines);
  const plate = d.plate && plates.includes(d.plate) ? d.plate : plates.length === 1 ? plates[0] : null;
  const lines = plate ? allLines.filter((l) => l.plate === plate) : allLines;
  const kasko = lines.find(isKasko);
  const cards = mergeLines(lines);

  const steps = stepsFor(d);
  const at: StepId = !answered(d) ? 'start' : steps.includes(d.at) ? d.at : 'report';
  const index = steps.indexOf(at);
  const last = index === steps.length - 1;
  const go = (n: number) => {
    if (n === 0 || answered(d)) set({ at: steps[Math.max(0, Math.min(n, steps.length - 1))] });
  };

  const locate = async () => {
    setLocating(true);
    const s = await currentSpot(true);
    setLocating(false);
    if (!s) return Alert.alert('Konum alınamadı', 'Konum izni verilmemiş ya da konum kapalı. Yol tabelasını ya da kilometre levhasını okuyun.');
    update((cur) => ({ ...cur, lat: s.lat, lng: s.lng, place: s.address ?? cur.place }));
  };

  const finish = () =>
    Alert.alert('Asistanı kapat', 'Tutanağınız ve işaretleriniz telefonda kalsın mı? İsterseniz sonra ana sayfadan dönersiniz.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => {
          clear();
          router.back();
        },
      },
      { text: 'Kalsın', onPress: () => router.back() },
    ]);

  const callInsurer = (l: InsurerLine) => {
    if (!l.phone) return;
    update((cur) => ({ ...cur, calls: [...cur.calls.filter((c) => c.policy_id !== l.policy_id), { policy_id: l.policy_id, company: l.company, time: clock(new Date()) }] }));
    void dial(l.phone);
  };
  const insurerCards = (list: InsurerLine[], action: string) => list.map((l) => <InsurerCard key={l.policy_id} line={l} action={action} calledAt={d.calls.find((c) => c.policy_id === l.policy_id)?.time} onCall={() => callInsurer(l)} />);

  const openServices = (l: InsurerLine) => {
    const url = l.services?.url;
    if (l.services?.source === 'list') setServices(l);
    else if (url) void WebBrowser.openBrowserAsync(url, { controlsColor: colors.navy, toolbarColor: colors.ivory }).catch(() => Linking.openURL(url));
  };
  const openReport = () => router.push('/accident-report');

  // Poliçe listesi hiç alınamadıysa (ilk açılış internetsizse) müşteri çıkmaza düşmesin
  const noLines = loading ? (
    <Note icon="clock" text="Poliçeleriniz yükleniyor…" />
  ) : failed ? (
    <Note icon="warning" tone="warn" text="Şirketinizin hattını göstermek için internet gerekiyor. Numara poliçenizin üzerinde de yazar.">
      <Button label="Tekrar dene" icon="refresh" variant="sand" height={46} onPress={retry} />
    </Note>
  ) : (
    <Note icon="warning" tone="warn" text="Yürürlükte kasko ya da trafik poliçeniz görünmüyor. Poliçenizin üzerindeki sigorta şirketi numarasını arayın." />
  );

  const [title, lead] = heading(at, d);
  const where = d.place.trim() || (d.lat !== null && d.lng !== null ? `${d.lat.toFixed(5)}, ${d.lng.toFixed(5)}` : '');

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
            <YesNo question="Kazaya karışan araçlarda yaralı var mı?" hint="Kendi aracınızda ya da karşı araçta." value={d.injured} onChange={(injured) => set({ injured })} alarm />
            {d.injured ? <Emergency onPress={() => void dial('112')} /> : null}
            <YesNo question="Kazaya karışan başka araç var mı?" value={d.has_other} onChange={(has_other) => set({ has_other })} />
            {plates.length > 1 ? (
              <View style={styles.card} accessibilityRole="radiogroup" accessibilityLabel="Hangi aracınızla?">
                <T weight="extrabold" size={17}>
                  Hangi aracınızla?
                </T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {plates.map((p) => (
                    <Pressable key={p} accessibilityRole="radio" accessibilityLabel={p} accessibilityState={{ selected: p === plate }} onPress={() => set({ plate: p })} style={[styles.choice, p === plate && styles.choiceOn]}>
                      <T weight="bold" size={14} color={p === plate ? '#FFFFFF' : colors.text}>
                        {p}
                      </T>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {at === 'safety' ? (
          <View style={{ gap: 12 }}>
            {todos(d.injured ? SAFE_INJURED : SAFE)}
            {locationAvailable() || where ? (
              <View style={styles.card}>
                <View style={{ gap: 4 }}>
                  <T weight="extrabold" size={15}>
                    Neredesiniz?
                  </T>
                  {where ? (
                    <T weight="bold" size={18} selectable style={{ lineHeight: 25 }}>
                      {where}
                    </T>
                  ) : (
                    <T size={13} color={colors.muted} style={{ lineHeight: 19 }}>
                      Telefonda yerinizi soracaklar. Adresi burada büyük yazıyla görüp okuyabilirsiniz.
                    </T>
                  )}
                </View>
                {locationAvailable() ? <Button label={where ? 'Yerimi yenile' : 'Yerimi göster'} icon="mapPin" variant="sand" height={48} loading={locating} onPress={() => void locate()} /> : null}
              </View>
            ) : null}
            {!d.injured ? (
              <Note icon="shieldAlert" tone="warn" text="Alkol şüphesi, kaçan araç ya da anlaşmazlık varsa 112'yi arayıp polis isteyin.">
                <Button label="112'yi ara" icon="phone" variant="outlineWarn" height={46} onPress={() => void dial('112')} />
              </Note>
            ) : null}
          </View>
        ) : null}

        {at === 'photos' ? (
          <View style={{ gap: 12 }}>
            {todos(photoTodos(d.has_other === true))}
            {d.injured ? (
              <Note icon="warning" tone="warn" title="Araçları oynatmayın" text="Yaralı olan kazada, polis gelip izin vermeden araçların yerini değiştirmeyin." />
            ) : (
              <Note icon="car" tone="ok" title="Çekimler bitti mi?" text={d.has_other ? 'Artık araçları güvenli bir yere alabilirsiniz.' : 'Artık aracınızı güvenli bir yere alabilirsiniz.'} />
            )}
            <Note icon="image" text="Çektikleriniz telefonunuzda kalsın, silmeyin. Sigorta şirketiniz sizden isteyebilir." />
            {d.old_photos.length ? (
              <Note icon="camera" title={`Önceki sürümde çektiğiniz ${d.old_photos.length} fotoğraf`} text="Açıp paylaş simgesiyle telefonunuza kaydedebilirsiniz. Bu kaydı silerseniz fotoğraflar da silinir.">
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {d.old_photos.map((f, i) => (
                    <Pressable key={f} accessibilityRole="button" accessibilityLabel={`Fotoğraf ${i + 1}, aç`} onPress={() => void openLocalFile(new File(photoUri(f)), `Kaza fotoğrafı ${i + 1}`, mimeFor(f)).catch(() => Alert.alert('Fotoğraf açılamadı'))} style={styles.choice}>
                      <T weight="bold" size={14}>{`Fotoğraf ${i + 1}`}</T>
                    </Pressable>
                  ))}
                </View>
              </Note>
            ) : null}
          </View>
        ) : null}

        {at === 'report' ? (
          <View style={{ gap: 12 }}>
            {canAgree(d) ? (
              <>
                {todos(AGREE)}
                <Button label="Tutanağı telefonda hazırla" icon="doc" variant="gold" onPress={openReport} />
                <T size={13} color={colors.muted} style={{ lineHeight: 19, textAlign: 'center' }}>
                  PDF olur; WhatsApp ya da e-postayla gönderir, yazdırıp imzalarsınız. Elinizde basılı tutanak varsa onu da doldurabilirsiniz.
                </T>
                <Note icon="shieldAlert" tone="warn" title="Bu durumlarda polis ya da jandarma çağırın" text="Ehliyetsiz ya da yaşı küçük sürücü, alkol şüphesi, trafik sigortası olmayan araç, kamu aracı ya da kamu malına zarar, anlaşmazlık." />
                <Button label="Nasıl doldurulur?" icon="book" variant="sand" height={46} onPress={() => router.push({ pathname: '/guides/[slug]', params: { slug: 'tutanak' } })} />
              </>
            ) : (
              <>
                {d.injured ? (
                  <Note icon="shieldAlert" text="Polis ya da jandarma gelene kadar kaza yerinden ayrılmayın. Tutanağın bir örneğini nereden alacağınızı sorun." />
                ) : (
                  <Note icon="help" text="Polis tutanağı gerekip gerekmediğini birazdan arayacağınız sigorta şirketinize sorun. Bariyer, direk, duvar gibi başkasına ait bir yere zarar verdiyseniz polis çağırın." />
                )}
                <View style={styles.card}>
                  <View style={{ gap: 4 }}>
                    <T weight="extrabold" size={16}>
                      Olayı sıcağı sıcağına yazın
                    </T>
                    <T size={14} color={colors.muted} style={{ lineHeight: 20 }}>
                      Kendi anlatımınızı ve krokinizi PDF yapıp sigorta şirketinize gönderebilirsiniz. Resmî tutanağın yerine geçmez.
                    </T>
                  </View>
                  <Button label="Kaza beyanı hazırla" icon="doc" variant="sand" height={48} onPress={openReport} />
                </View>
              </>
            )}
          </View>
        ) : null}

        {at === 'other' ? (
          <View style={{ gap: 12 }}>
            {todos(OTHER)}
            <Note icon="idcard" text="Siz de kendi ruhsat, ehliyet ve trafik sigortası bilgilerinizi karşı tarafa verin." />
          </View>
        ) : null}

        {at === 'car' ? (
          <View style={{ gap: 12 }}>
            <YesNo question="Aracınız yürüyor mu?" hint="Sıvı kaçağı, sürten lastik ya da yanmayan far varsa Hayır deyin." value={d.drivable} onChange={(drivable) => set({ drivable })} />
            {d.drivable === true ? (
              <Note icon="wrench" tone="ok" title="Yolunuza devam edebilirsiniz" text="En kısa sürede anlaşmalı bir servise gidip hasar dosyanızı açtırın.">
                {lines
                  .filter((l, i) => l.services && lines.findIndex((x) => x.services && x.company === l.company) === i)
                  .map((l) => (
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
                {kasko ? insurerCards([kasko], 'Çekici iste') : cards.length ? insurerCards(cards, 'Ara') : noLines}
              </>
            ) : null}
          </View>
        ) : null}

        {at === 'call' ? (
          <View style={{ gap: 12 }}>
            {cards.length ? insurerCards(cards, 'Ara') : noLines}
            {kasko && cards.length > 1 ? (
              <T size={13} color={colors.muted} style={{ lineHeight: 19 }}>
                Kendi aracınızın hasarı için kasko şirketinizi arayın.
              </T>
            ) : null}
            {!kasko && lines.length && d.has_other ? (
              <Note icon="help" text="Kaskonuz yoksa aracınızın hasarı, kusurlu olan karşı tarafın trafik sigortasından istenir. Karşı tarafın sigorta şirketini de arayın." />
            ) : null}
            <Note icon="shieldAlert" title="Dosyayı sigorta şirketiniz açar" text="Anadolu Birlik Sigorta acentenizdir: kaza ihbarı almaz, hasar dosyası açmaz. Bu ekran size yalnız yol gösterir." />

            {lines.length ? (
              <View style={[styles.card, { gap: 0, paddingVertical: 6 }]}>
                <T weight="extrabold" size={15} style={{ paddingTop: 10, paddingBottom: 4 }}>
                  Telefonda okuyacaklarınız
                </T>
                <Row label="Plakanız" value={lines[0].plate || '—'} />
                <Row label={`${lines[0].type} poliçe no`} value={lines[0].policy_number} />
                <Row label="Kaza zamanı" value={[d.date ? isoToTr(d.date) : '', d.time].filter(Boolean).join(' ') || '—'} last={!where} />
                {where ? <Row label="Kaza yeri" value={where} last /> : null}
              </View>
            ) : null}
            {todos(CALL)}
            <View style={styles.card}>
              <View style={{ gap: 4 }}>
                <T weight="extrabold" size={16}>
                  {canAgree(d) ? 'Kaza tutanağınız' : 'Kaza beyanınız'}
                </T>
                <T size={14} color={colors.muted} style={{ lineHeight: 20 }}>
                  {`PDF'i WhatsApp ya da e-postayla ${canAgree(d) ? 'karşı tarafa ve ' : ''}sigorta şirketinize gönderebilirsiniz.`}
                </T>
              </View>
              <Button label={canAgree(d) ? 'Tutanağı aç ve gönder' : 'Beyanı aç ve gönder'} icon="share" variant="sand" height={48} onPress={openReport} />
            </View>
          </View>
        ) : null}

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
          {index > 0 ? <Button label="Geri" variant="sand" onPress={() => go(index - 1)} style={{ flex: 1 }} /> : null}
          <Button
            label={!answered(d) ? 'İki soruyu yanıtlayın' : last ? 'Bitir' : steps[index + 1] === 'call' ? 'Şirketimi arayacağım' : 'Devam'}
            onPress={() => (last ? finish() : go(index + 1))}
            style={{ flex: 2 }}
            disabled={!answered(d)}
          />
        </View>
        <T size={12} color={colors.muted} style={{ textAlign: 'center', lineHeight: 18 }}>
          {"Bu ekrandaki hiçbir bilgi Anadolu Birlik Sigorta'ya gönderilmez. İnternet olmadan da çalışır."}
        </T>
      </ProfileScreen>

      {services ? <ProvidersSheet visible onClose={() => setServices(null)} policyId={services.policy_id} kind="service" subtitle={services.company} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  bar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.track },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, gap: 12 },
  choice: { minHeight: 46, paddingHorizontal: 16, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, justifyContent: 'center' },
  choiceOn: { backgroundColor: colors.navy, borderColor: colors.navy },
});
