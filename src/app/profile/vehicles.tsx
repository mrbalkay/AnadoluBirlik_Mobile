/** Araçlarım — plaka, ruhsat ve araç bilgileri; değişiklik temsilci onayıyla. */
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { useHome, usePolicies, usePolicy, useProfile, useSaveDates, useVehicleSold, useVehicleUnsold } from '../../api/hooks';
import type { ProfileVehicle } from '../../api/types';
import { Icon } from '../../components/Icon';
import { AddButton, FormSheet, ItemCard, PendingBanner, ProfileScreen, isoToTr, type FormField, type FormValues } from '../../components/profile';
import { Button, ErrorView, Loading, T } from '../../components/ui';
import { colors } from '../../theme';
import { whatsappRep } from '../../utils/contact';
import { formatTL } from '../../utils/format';
import { estimateInspection } from '../../utils/inspection';
import { confirmRemove, useSectionRequest } from '../../utils/useProfileSave';

const FIELDS: FormField[] = [
  { key: 'plate', label: 'Plaka', kind: 'text', autoCapitalize: 'characters', placeholder: '34 ABC 123', maxLength: 12 },
  { key: 'brand_model', label: 'Marka / Model', kind: 'text', autoCapitalize: 'words' },
  { key: 'model_year', label: 'Model yılı', kind: 'text', keyboard: 'number-pad', maxLength: 4 },
  { key: 'type', label: 'Tür', kind: 'choice', options: ['Otomobil', 'Motosiklet', 'Kamyonet', 'Diğer'].map((v) => ({ value: v, label: v })) },
  { key: 'document_serial', label: 'Ruhsat seri no', kind: 'text', autoCapitalize: 'characters', maxLength: 12 },
  { key: 'sasi_no', label: 'Şasi no', kind: 'text', autoCapitalize: 'characters', maxLength: 17 },
  { key: 'motor_no', label: 'Motor no', kind: 'text', autoCapitalize: 'characters', maxLength: 20 },
];

/** "34abc123" → "34 ABC 123" */
function normPlate(v: string) {
  const s = v.toLocaleUpperCase('tr-TR').replace(/[^0-9A-ZÇĞİÖŞÜ]/g, '');
  const m = /^(\d{2})([A-ZÇĞİÖŞÜ]{1,3})(\d{2,5})$/.exec(s);
  return m ? `${m[1]} ${m[2]} ${m[3]}` : v.trim().toLocaleUpperCase('tr-TR');
}

/** Yerel bugünün tarihi (YYYY-MM-DD) */
function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const norm = (p: string) => p.replace(/\s/g, '').toLocaleUpperCase('tr-TR');


const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const monthLabel = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return m ? `${MONTHS[m - 1]} ${y}` : ym;
};
/** "₺1.250.000" → 1250000 */
const money = (v: string) => Number(v.replace(/[^\d,]/g, '').replace(',', '.')) || 0;

/** TSB kasko değeri; kasko poliçesindeki araç bedelinden %10+ yüksekse teminat uyarısı */
function KaskoValue({ v, kaskoPolicyId }: { v: ProfileVehicle; kaskoPolicyId: number }) {
  const policy = usePolicy(kaskoPolicyId);
  const home = useHome();
  const kv = v.kasko_value;
  if (!kv) return null;
  const insured = money(policy.data?.coverages.find((c) => /araç değeri|araç bedeli/i.test(c.name))?.value ?? '');
  const low = insured > 0 && kv.amount > insured * 1.1;
  return (
    <View style={{ paddingHorizontal: 12, gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="card" size={16} color={colors.goldText} />
        <T size={12} color={colors.muted} style={{ flex: 1 }}>
          Kasko değeri ≈ {formatTL(kv.amount)} · {monthLabel(kv.list_month)} listesi
        </T>
      </View>
      {low ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => void whatsappRep(home.data?.representative, `Merhaba, ${v.plate} aracımın kasko değeri güncel listede ${formatTL(kv.amount)}; poliçemdeki araç bedelini güncellemek istiyorum.`)}
          style={{ backgroundColor: colors.warnBg, borderRadius: 12, padding: 10, flexDirection: 'row', gap: 8, alignItems: 'center' }}
        >
          <Icon name="warning" size={16} color={colors.warnText} />
          <T size={12} color={colors.warnText} style={{ flex: 1 }}>
            Poliçenizdeki araç bedeli ({formatTL(insured)}) güncel değerin altında kalmış olabilir. Temsilcime sor
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

export default function AraclarimScreen() {
  const { data: p, isLoading, error, refetch, isRefetching } = useProfile();
  const policies = usePolicies('active');
  const { send, withdraw, sending, cancelling, error: reqErr, setError } = useSectionRequest();
  const [edit, setEdit] = useState<number | 'new' | null>(null);
  const saveDates = useSaveDates();
  // Açılışta sabitlenir: FormSheet her yeni `initial` nesnesinde alanları sıfırlar
  const [insp, setInsp] = useState<{ plate: string; initial: FormValues } | null>(null);
  const [inspErr, setInspErr] = useState<string | null>(null);
  const sold = useVehicleSold();
  const unsold = useVehicleUnsold();
  // "Aracı sattım" penceresi — tarih açılışta bugüne sabitlenir
  const [sell, setSell] = useState<{ plate: string; initial: FormValues } | null>(null);
  const [sellErr, setSellErr] = useState<string | null>(null);

  if (isLoading) return <Loading />;
  if (error || !p) return <ErrorView message={(error as Error)?.message ?? 'Bilgiler alınamadı.'} onRetry={refetch} />;

  const pending = p.pending.vehicles;
  const close = () => {
    setEdit(null);
    setError(null);
  };
  const inspection = (plate: string, modelYear: string | null) => {
    const known = p.dates?.inspections.find((x) => norm(x.plate) === norm(plate))?.date ?? null;
    if (known) return { known: true, label: `Muayene: ${isoToTr(known)}` };
    const y = Number(modelYear);
    return { known: false, label: y > 1950 ? `Muayene: tahmini ${isoToTr(estimateInspection(y))}` : 'Muayene tarihi girilmemiş' };
  };
  const saveInspection = (v: FormValues) => {
    if (!insp) return;
    setInspErr(null);
    saveDates.mutate(
      { inspections: { [insp.plate]: (v.date as string | null) ?? null } },
      {
        onSuccess: () => {
          setInsp(null);
          Alert.alert('Kaydedildi', 'Muayeneden 30, 7 ve 1 gün önce size hatırlatacağız.');
        },
        onError: (e) => setInspErr((e as Error).message),
      },
    );
  };
  const submitSold = (v: FormValues): string | void => {
    if (!sell) return;
    const date = v.sold_at as string | null;
    if (!date) return 'Satış tarihini girin.';
    if (date > todayIso()) return 'Satış tarihi bugünden sonra olamaz.';
    const plate = sell.plate;
    Alert.alert(`${plate} satıldı olarak işaretlensin mi?`, `Satış tarihi: ${isoToTr(date)}. Bu araca ait hatırlatmalar duracak.`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Onayla',
        onPress: () => {
          setSellErr(null);
          sold.mutate(
            { plate, sold_at: date },
            {
              onSuccess: () => {
                setSell(null);
                Alert.alert('Kaydedildi', 'Temsilcinize bilgi verildi; trafik ve kasko poliçelerinizin iptal ve prim iadesi işlemlerini başlatacak.');
              },
              onError: (e) => setSellErr((e as Error).message),
            },
          );
        },
      },
    ]);
  };
  const undoSold = (plate: string) =>
    Alert.alert('Satışı geri al', `${plate} yeniden aktif aracınız olarak görünsün mü?`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Geri al',
        onPress: () => unsold.mutate({ plate }, { onError: (e) => Alert.alert('İşlem yapılamadı', (e as Error).message) }),
      },
    ]);
  const active = p.vehicles.map((v, i) => ({ v, i })).filter((x) => !x.v.sold_at);
  const soldList = p.vehicles.filter((v) => !!v.sold_at);

  const policyFor = (plate: string) => policies.data?.find((x) => norm(x.subject).includes(norm(plate)));

  const submit = (v: FormValues): string | void => {
    if (!v.plate) return 'Plaka boş bırakılamaz.';
    const plate = normPlate(String(v.plate));
    if (!/^\d{2} [A-ZÇĞİÖŞÜ]{1,3} \d{2,5}$/.test(plate)) return 'Plakayı 34 ABC 123 biçiminde girin.';
    if (v.model_year && !/^(19|20)\d{2}$/.test(String(v.model_year))) return 'Model yılı 4 haneli olmalı.';
    const item: ProfileVehicle = {
      plate,
      brand_model: (v.brand_model as string) ?? null,
      model_year: (v.model_year as string) ?? null,
      type: (v.type as string) ?? null,
      document_serial: (v.document_serial as string) ?? null,
      sasi_no: (v.sasi_no as string) ?? null,
      motor_no: (v.motor_no as string) ?? null,
    };
    const list = [...p.vehicles];
    if (list.some((x, i) => norm(x.plate) === norm(plate) && i !== edit)) return 'Bu plaka listenizde zaten var.';
    if (edit === 'new') list.push(item);
    else if (typeof edit === 'number') list[edit] = item;
    void send('vehicles', list, close);
  };

  return (
    <ProfileScreen title="Araçlarım" sub="Plaka, şasi ve motor numarası değişiklikleri temsilci onayına gider. Ruhsat fotoğrafını Belgelerim'e eklerseniz onay hızlanır." refreshing={isRefetching} onRefresh={() => void refetch()}>
      <PendingBanner request={pending} onCancel={() => pending && withdraw(pending.id)} cancelling={cancelling} />
      <View style={{ gap: 10 }}>
        {active.map(({ v, i }) => {
          const pol = policyFor(v.plate);
          return (
            <View key={`${v.plate}-${i}`} style={{ gap: 6 }}>
            <ItemCard
              icon="car"
              tint={colors.infoBg}
              color={colors.blue}
              title={v.plate}
              meta={[v.brand_model, v.model_year, v.type, pol ? `${pol.type} · ${pol.days_left} gün` : null].filter(Boolean).join(' · ') || 'Araç bilgisi eksik'}
              onEdit={pending ? undefined : () => setEdit(i)}
              onRemove={pending ? undefined : () => confirmRemove(v.plate, () => void send('vehicles', p.vehicles.filter((_, j) => j !== i)))}
            />
            <KaskoValue v={v} kaskoPolicyId={policies.data?.find((x) => x.type_code === 'KSK' && norm(x.subject).includes(norm(v.plate)))?.id ?? 0} />
            <Pressable accessibilityRole="button" accessibilityLabel={`${v.plate} giderler ve park yeri`} onPress={() => router.push({ pathname: '/vehicle', params: { plate: v.plate } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 4 }}>
              <Icon name="receipt" size={16} color={colors.goldText} />
              <T weight="bold" size={12} color={colors.goldText} style={{ flex: 1 }}>
                Giderler, tarihler ve park yeri
              </T>
              <Icon name="chevronRight" size={14} color={colors.goldText} />
            </Pressable>
            {p.dates ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`${v.plate} muayene tarihi`} onPress={() => setInsp({ plate: v.plate, initial: { date: p.dates?.inspections.find((x) => norm(x.plate) === norm(v.plate))?.date ?? null } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 }}>
                <Icon name="calendar" size={16} color={colors.blue} />
                <T size={12} color={inspection(v.plate, v.model_year).known ? colors.muted : colors.warnText} style={{ flex: 1 }}>
                  {inspection(v.plate, v.model_year).label}
                </T>
                <T weight="bold" size={12} color={colors.goldText}>
                  {inspection(v.plate, v.model_year).known ? 'Değiştir' : 'Tarihi gir'}
                </T>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${v.plate} aracını sattım`}
              disabled={!!pending}
              onPress={() => {
                setSellErr(null);
                setSell({ plate: v.plate, initial: { sold_at: todayIso() } });
              }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, opacity: pending ? 0.5 : 1 }}
            >
              <Icon name="receipt" size={16} color={colors.muted} />
              <T weight="bold" size={12} color={colors.goldText}>
                Aracı sattım
              </T>
            </Pressable>
            </View>
          );
        })}
        <AddButton label="Araç ekle" onPress={() => setEdit('new')} disabled={!!pending} />
      </View>
      {soldList.length ? (
        <View style={{ gap: 10 }}>
          <T weight="extrabold" size={12} color={colors.goldText} style={{ letterSpacing: 1.2, paddingHorizontal: 4 }}>
            SATILAN ARAÇLAR
          </T>
          {soldList.map((v) => (
            <View key={`sold-${v.plate}`} style={{ gap: 6, opacity: 0.6 }}>
              <ItemCard icon="car" tint={colors.track} color={colors.muted} title={v.plate} meta={[`Satıldı · ${isoToTr(v.sold_at)}`, v.brand_model].filter(Boolean).join(' · ')} />
              <Pressable accessibilityRole="button" accessibilityLabel={`${v.plate} satışını geri al`} onPress={() => undoSold(v.plate)} disabled={unsold.isPending} style={{ paddingHorizontal: 12 }}>
                <T weight="bold" size={12} color={colors.goldText}>
                  Satışı geri al
                </T>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      <Button label="Ruhsat fotoğrafı ekle" variant="sand" icon="camera" onPress={() => router.push('/documents')} />

      {insp ? (
        <FormSheet
          visible
          title={`${insp.plate} muayene tarihi`}
          note="Ruhsatınızdaki son muayene geçerlilik tarihini girin. Silmek için boş bırakıp kaydedin."
          fields={[{ key: 'date', label: 'Muayene geçerlilik tarihi', kind: 'date' }]}
          initial={insp.initial}
          submitLabel="Kaydet"
          saving={saveDates.isPending}
          error={inspErr}
          onClose={() => setInsp(null)}
          onSubmit={saveInspection}
        />
      ) : null}
      {sell ? (
        <FormSheet
          visible
          title={`${sell.plate} — Aracı sattım`}
          note="Temsilciniz trafik ve kasko poliçelerinizin iptal ve prim iadesi işlemlerini başlatır."
          fields={[{ key: 'sold_at', label: 'Satış tarihi', kind: 'date' }]}
          initial={sell.initial}
          submitLabel="Devam"
          saving={sold.isPending}
          error={sellErr}
          onClose={() => setSell(null)}
          onSubmit={submitSold}
        />
      ) : null}
      {edit !== null ? (
        <FormSheet
          visible
          title={edit === 'new' ? 'Araç ekle' : 'Aracım'}
          fields={FIELDS}
          initial={edit === 'new' ? {} : (p.vehicles[edit] as unknown as FormValues)}
          submitLabel="Temsilcime gönder"
          saving={sending}
          error={reqErr}
          onClose={close}
          onSubmit={submit}
        />
      ) : null}
    </ProfileScreen>
  );
}
