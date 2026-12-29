/**
 * Kaza tutanağı — resmî formun alanları telefonda doldurulur, PDF'i müşteri kendisi gönderir.
 * Hiçbir bilgi CRM'e gitmez. Boş bırakılan alanlar PDF'te elle yazılsın diye boş kalır.
 * Yaralı ya da tek araçlı kazada belge "beyan formu"dur (utils/crashReportPdf).
 */
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View, type TextInputProps } from 'react-native';

import { useProfile } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { Field, Note } from '../components/AccidentParts';
import { Causes, Fold, ImpactPicker, SideTag, SketchField } from '../components/CrashReportParts';
import { ProfileScreen, isoToTr, trToIso } from '../components/profile';
import { Button, T } from '../components/ui';
import { colors } from '../theme';
import { answered, canAgree, type AccidentDraft } from '../utils/accident';
import { FIELDS, GROUPS, filledCount, sketchEmpty, toggleCause, withDefaults, type Keyboard, type Party, type PartyField, type Side } from '../utils/crashReport';
import { crashReportPdf, reportTitle } from '../utils/crashReportPdf';
import { isKasko, platesOf } from '../utils/insurerLines';
import { currentSpot, locationAvailable } from '../utils/location';
import { prettyPhone } from '../utils/safe';
import { openPdf, sharePdf } from '../utils/sharePdf';
import { useAccidentDraft } from '../utils/useAccidentDraft';
import { useInsurerLines } from '../utils/useInsurerLines';

const INPUT: Record<Keyboard, TextInputProps> = {
  text: {},
  words: { autoCapitalize: 'words' },
  plate: { autoCapitalize: 'characters', autoCorrect: false },
  number: { keyboardType: 'number-pad' },
  phone: { keyboardType: 'phone-pad' },
  email: { keyboardType: 'email-address', autoCapitalize: 'none', autoCorrect: false },
};
type Part = 'when' | Side | 'how' | 'witness';

const maskDate = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('.');
};
const maskTime = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 4);
  return d.length <= 2 ? d : `${d.slice(0, 2)}:${d.slice(2)}`;
};
const samePlate = (a: string, b: string) => a.replace(/\s/g, '').toLocaleUpperCase('tr-TR') === b.replace(/\s/g, '').toLocaleUpperCase('tr-TR');

function PartyFields({ value, onChange }: { value: Party; onChange: (p: Party) => void }) {
  const [all, setAll] = useState(false);
  const row = (f: (typeof FIELDS)[number]) => <Field key={f.id} label={f.label} value={value[f.id] ?? ''} onChangeText={(t) => onChange({ [f.id]: t } as Partial<Record<PartyField, string>>)} maxLength={f.max} {...INPUT[f.kind]} />;
  return (
    <>
      {(['driver', 'vehicle', 'policy'] as const).map((g) => (
        <View key={g} style={{ gap: 12 }}>
          <T weight="extrabold" size={14} color={colors.goldText}>
            {GROUPS[g]}
          </T>
          {FIELDS.filter((f) => f.group === g && (all || f.main)).map(row)}
        </View>
      ))}
      <Button label={all ? 'Diğer alanları gizle' : `Diğer alanlar (${FIELDS.filter((f) => !f.main).length})`} variant="sand" height={46} onPress={() => setAll(!all)} />
    </>
  );
}

export default function KazaTutanagiScreen() {
  const { customer } = useAuth();
  const profile = useProfile();
  const { lines } = useInsurerLines();
  const { d, update, set } = useAccidentDraft();
  const [open, setOpen] = useState<Part | null>('when');
  const [dateText, setDateText] = useState(() => isoToTr(d.date));
  const [locating, setLocating] = useState(false);

  if (!answered(d)) return <Redirect href="/accident" />;

  const agreed = canAgree(d);
  const two = d.has_other === true;
  const plates = platesOf(lines);
  const plate = d.plate ?? (plates.length === 1 ? plates[0] : '');
  // 6. bölüm TRAFİK poliçesinindir; kasko buraya yazılmaz
  const traffic = lines.find((l) => !isKasko(l) && l.plate === plate);
  const car = profile.data?.vehicles.find((v) => samePlate(v.plate, plate));
  const phone = customer?.phone ? prettyPhone(customer.phone) : '';
  const a = withDefaults(d.form.a, {
    name: customer?.full_name ?? '',
    phone,
    email: customer?.email ?? '',
    plate,
    model: [car?.brand_model, car?.model_year].filter(Boolean).join(' '),
    chassis: car?.sasi_no ?? '',
    ...(traffic ? { insured: customer?.full_name ?? '', insured_phone: phone, insured_email: customer?.email ?? '', insurer: traffic.company, policy_no: traffic.policy_number, policy_dates: traffic.dates ?? '' } : {}),
  });
  const { b, causes, sketch, witness } = d.form;

  const setForm = (p: Partial<AccidentDraft['form']>) => update((cur) => ({ ...cur, form: { ...cur.form, ...p } }));
  const setParty = (side: Side, p: Party) => update((cur) => ({ ...cur, form: { ...cur.form, [side]: { ...cur.form[side], ...p } } }));
  const toggle = (p: Part) => setOpen(open === p ? null : p);

  const setDate = (t: string) => {
    const v = maskDate(t);
    setDateText(v);
    const iso = trToIso(v);
    // Yarım tarih kayda boş yazılır; PDF'te elle doldurulacak yer kalır
    set({ date: iso && iso !== 'invalid' ? iso : '' });
  };
  const locate = async () => {
    setLocating(true);
    const s = await currentSpot(true);
    setLocating(false);
    if (!s) return Alert.alert('Konum alınamadı', 'Konum izni verilmemiş ya da konum kapalı. Kaza yerini yazarak devam edebilirsiniz.');
    update((cur) => ({ ...cur, lat: s.lat, lng: s.lng, place: cur.place.trim() ? cur.place : (s.address ?? '') }));
  };

  const title = reportTitle(d);
  const fileName = [agreed ? 'Kaza-Tutanagi' : 'Kaza-Beyani', (a.plate ?? '').replace(/\s/g, ''), d.date].filter(Boolean).join('-');
  const marks = causes.a.length + (two ? causes.b.length : 0);
  const how = [marks ? `${marks} kutu` : '', a.zone || b.zone ? 'darbe yeri' : '', sketchEmpty(sketch) ? '' : 'kroki', a.view?.trim() || b.view?.trim() ? 'görüş' : ''].filter(Boolean).join(', ');
  const brief = (p: Party) => [p.name?.trim(), p.plate?.trim().toLocaleUpperCase('tr-TR')].filter(Boolean).join(', ') || 'Boş';

  return (
    <ProfileScreen title={agreed ? 'Kaza tutanağı' : 'Kaza beyanı'} sub={agreed ? 'Karşı tarafla birlikte doldurun. Boş bıraktığınız alanlar belgede boş kalır, elle yazabilirsiniz.' : 'Kendi anlatımınızdır; polis ya da jandarma tutanağının yerine geçmez.'}>
      <Note icon="shield" text="Belge telefonunuzda hazırlanır. Anadolu Birlik Sigorta'ya gitmez; kime gönderileceğini siz seçersiniz." />

      <Fold icon="mapPin" title="Kaza yeri ve zamanı" summary={[dateText, d.time, d.place.trim()].filter(Boolean).join(', ')} open={open === 'when'} onToggle={() => toggle('when')}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Field label="Tarih" value={dateText} onChangeText={setDate} keyboardType="number-pad" placeholder="GG.AA.YYYY" maxLength={10} />
          </View>
          <View style={{ width: 110 }}>
            <Field label="Saat" value={d.time} onChangeText={(t) => set({ time: maskTime(t) })} keyboardType="number-pad" placeholder="SS:DD" maxLength={5} />
          </View>
        </View>
        <Field label="Kaza yeri" value={d.place} onChangeText={(t) => set({ place: t })} placeholder="İl, ilçe, mahalle, cadde, sokak" maxLength={160} />
        {locationAvailable() ? <Button label={d.lat !== null ? 'Konum eklendi, yenile' : 'Konumumu ekle'} icon="mapPin" variant="sand" height={46} loading={locating} onPress={() => void locate()} /> : null}
      </Fold>

      <Fold side="a" title="Siz" summary={`${brief(a)} (${filledCount(a)} / ${FIELDS.length} alan)`} open={open === 'a'} onToggle={() => toggle('a')}>
        <PartyFields value={a} onChange={(p) => setParty('a', p)} />
      </Fold>

      {two ? (
        <Fold side="b" title="Karşı taraf" summary={filledCount(b) ? `${brief(b)} (${filledCount(b)} / ${FIELDS.length} alan)` : 'Ruhsat, ehliyet ve poliçesinden yazın'} open={open === 'b'} onToggle={() => toggle('b')}>
          <PartyFields value={b} onChange={(p) => setParty('b', p)} />
        </Fold>
      ) : null}

      <Fold icon="car" title="Kaza nasıl oldu?" summary={how || 'Kroki, darbe yeri, görüş'} open={open === 'how'} onToggle={() => toggle('how')}>
        <View style={{ gap: 10 }}>
          <T weight="extrabold" size={14} color={colors.goldText}>
            Çarpışma anının krokisi
          </T>
          <SketchField value={sketch} two={two} onChange={(s) => setForm({ sketch: s })} />
        </View>
        <View style={{ gap: 10 }}>
          <T weight="extrabold" size={14} color={colors.goldText}>
            Araç nereden darbe aldı?
          </T>
          <View style={{ flexDirection: 'row' }}>
            <ImpactPicker side="a" value={a.zone} onChange={(zone) => setParty('a', { zone })} />
            {two ? <ImpactPicker side="b" value={b.zone} onChange={(zone) => setParty('b', { zone })} /> : null}
          </View>
        </View>
        {two ? (
          <View style={{ gap: 4 }}>
            <T weight="extrabold" size={14} color={colors.goldText}>
              Uygun kutuları işaretleyin
            </T>
            <T size={13} color={colors.muted} style={{ lineHeight: 19 }}>
              Zorunlu değil. Hangi araç için geçerliyse onun harfine dokunun.
            </T>
            <Causes value={causes} sides={['a', 'b']} onToggle={(s, i) => update((cur) => ({ ...cur, form: toggleCause(cur.form, s, i) }))} />
          </View>
        ) : null}
        <Field label={two ? 'Sizin görüşünüz' : 'Ne oldu?'} value={a.view ?? ''} onChangeText={(view) => setParty('a', { view })} multiline maxLength={600} placeholder="Örn. Kırmızı ışıkta beklerken arkadan çarptı." />
        {two ? <Field label="Karşı sürücünün görüşü" value={b.view ?? ''} onChangeText={(view) => setParty('b', { view })} multiline maxLength={600} /> : null}
      </Fold>

      <Fold icon="users" title="Görgü tanığı" summary={witness.name.trim() || 'Varsa yazın'} open={open === 'witness'} onToggle={() => toggle('witness')}>
        <Field label="Tanığın adı soyadı" value={witness.name} onChangeText={(name) => setForm({ witness: { ...witness, name } })} autoCapitalize="words" maxLength={60} />
        <Field label="Tanığın telefonu" value={witness.phone} onChangeText={(p) => setForm({ witness: { ...witness, phone: p } })} keyboardType="phone-pad" maxLength={20} />
        <Field label="Tanığın adresi" value={witness.address} onChangeText={(address) => setForm({ witness: { ...witness, address } })} maxLength={100} />
      </Fold>

      {agreed ? (
        <View style={{ backgroundColor: colors.warnBg, borderRadius: 18, padding: 16, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T weight="extrabold" size={15} style={{ flex: 1 }}>
              İmza kâğıt üzerinde atılır
            </T>
            <SideTag side="a" size={22} />
            <SideTag side="b" size={22} />
          </View>
          <T size={14} style={{ lineHeight: 21 }}>
            İki nüsha yazdırın; ikisini de iki taraf ıslak imzalasın, birer nüsha sizde ve karşı tarafta kalsın. Yanınızda yazıcı yoksa bilgileri basılı tutanağa geçirip onu imzalayın.
          </T>
        </View>
      ) : null}

      <View style={{ gap: 10 }}>
        <Button label="WhatsApp ya da e-postayla gönder" icon="share" variant="gold" onPress={() => void sharePdf(crashReportPdf(d, a), fileName, title)} />
        <Button label="PDF'i aç" icon="doc" variant="sand" height={48} onPress={() => void openPdf(crashReportPdf(d, a), fileName, title)} />
      </View>
      <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={8} style={{ alignSelf: 'center', padding: 8 }}>
        <T weight="bold" size={14} color={colors.goldText}>
          Kaza asistanına dön
        </T>
      </Pressable>
    </ProfileScreen>
  );
}
