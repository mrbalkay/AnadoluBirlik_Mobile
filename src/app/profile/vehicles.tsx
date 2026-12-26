/** Araçlarım — plaka, ruhsat ve araç bilgileri; değişiklik temsilci onayıyla. */
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { usePolicies, useProfile, useSaveDates } from '../../api/hooks';
import type { ProfileVehicle } from '../../api/types';
import { Icon } from '../../components/Icon';
import { AddButton, FormSheet, ItemCard, PendingBanner, ProfileScreen, isoToTr, type FormField, type FormValues } from '../../components/profile';
import { Button, ErrorView, Loading, T } from '../../components/ui';
import { colors } from '../../theme';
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

const norm = (p: string) => p.replace(/\s/g, '').toLocaleUpperCase('tr-TR');

export default function AraclarimScreen() {
  const { data: p, isLoading, error, refetch, isRefetching } = useProfile();
  const policies = usePolicies('active');
  const { send, withdraw, sending, cancelling, error: reqErr, setError } = useSectionRequest();
  const [edit, setEdit] = useState<number | 'new' | null>(null);
  const saveDates = useSaveDates();
  // Açılışta sabitlenir: FormSheet her yeni `initial` nesnesinde alanları sıfırlar
  const [insp, setInsp] = useState<{ plate: string; initial: FormValues } | null>(null);
  const [inspErr, setInspErr] = useState<string | null>(null);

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
        {p.vehicles.map((v, i) => {
          const pol = policyFor(v.plate);
          return (
            <View key={`${v.plate}-${i}`} style={{ gap: 6 }}>
            <ItemCard
              icon="car"
              tint={colors.infoBg}
              color={colors.navyRaised}
              title={v.plate}
              meta={[v.brand_model, v.model_year, v.type, pol ? `${pol.type} · ${pol.days_left} gün` : null].filter(Boolean).join(' · ') || 'Araç bilgisi eksik'}
              onEdit={pending ? undefined : () => setEdit(i)}
              onRemove={pending ? undefined : () => confirmRemove(v.plate, () => void send('vehicles', p.vehicles.filter((_, j) => j !== i)))}
            />
            {p.dates ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`${v.plate} muayene tarihi`} onPress={() => setInsp({ plate: v.plate, initial: { date: p.dates?.inspections.find((x) => norm(x.plate) === norm(v.plate))?.date ?? null } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 }}>
                <Icon name="calendar" size={16} color={colors.navyRaised} />
                <T size={12} color={inspection(v.plate, v.model_year).known ? colors.muted : colors.warnText} style={{ flex: 1 }}>
                  {inspection(v.plate, v.model_year).label}
                </T>
                <T weight="bold" size={12} color={colors.goldText}>
                  {inspection(v.plate, v.model_year).known ? 'Değiştir' : 'Tarihi gir'}
                </T>
              </Pressable>
            ) : null}
            </View>
          );
        })}
        <AddButton label="Araç ekle" onPress={() => setEdit('new')} disabled={!!pending} />
      </View>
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
