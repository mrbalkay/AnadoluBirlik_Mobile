/** Araçlarım — plaka, ruhsat ve araç bilgileri; değişiklik temsilci onayıyla. */
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { usePolicies, useProfile } from '../../api/hooks';
import type { ProfileVehicle } from '../../api/types';
import { AddButton, FormSheet, ItemCard, PendingBanner, ProfileScreen, type FormField, type FormValues } from '../../components/profile';
import { Button, ErrorView, Loading } from '../../components/ui';
import { colors } from '../../theme';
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

  if (isLoading) return <Loading />;
  if (error || !p) return <ErrorView message={(error as Error)?.message ?? 'Bilgiler alınamadı.'} onRetry={refetch} />;

  const pending = p.pending.vehicles;
  const close = () => {
    setEdit(null);
    setError(null);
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
            <ItemCard
              key={`${v.plate}-${i}`}
              icon="car"
              tint={colors.infoBg}
              color={colors.navyRaised}
              title={v.plate}
              meta={[v.brand_model, v.model_year, v.type, pol ? `${pol.type} · ${pol.days_left} gün` : null].filter(Boolean).join(' · ') || 'Araç bilgisi eksik'}
              onEdit={pending ? undefined : () => setEdit(i)}
              onRemove={pending ? undefined : () => confirmRemove(v.plate, () => void send('vehicles', p.vehicles.filter((_, j) => j !== i)))}
            />
          );
        })}
        <AddButton label="Araç ekle" onPress={() => setEdit('new')} disabled={!!pending} />
      </View>
      <Button label="Ruhsat fotoğrafı ekle" variant="sand" icon="camera" onPress={() => router.push('/documents')} />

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
