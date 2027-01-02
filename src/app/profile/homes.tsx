/** Konutlarım — UAVT adres kodu, DASK ve konut poliçe bilgileri; temsilci onayıyla. */
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { useProfile } from '../../api/hooks';
import type { ProfileHome } from '../../api/types';
import { AddButton, FormSheet, ItemCard, PendingBanner, ProfileScreen, isoToTr, type FormField, type FormValues } from '../../components/profile';
import { Button, ErrorView, Loading } from '../../components/ui';
import { colors } from '../../theme';
import { confirmRemove, useSectionRequest } from '../../utils/useProfileSave';

const FIELDS: FormField[] = [
  { key: 'uavt_code', label: 'UAVT adres kodu (10 hane)', kind: 'text', keyboard: 'number-pad', maxLength: 10 },
  { key: 'has_dask', label: 'DASK poliçesi var', kind: 'switch' },
  { key: 'dask_expiry', label: 'DASK bitiş tarihi', kind: 'date' },
  { key: 'has_konut', label: 'Konut sigortası var', kind: 'switch' },
  { key: 'konut_expiry', label: 'Konut sigortası bitiş tarihi', kind: 'date' },
];

const PURPLE = colors.purple;
const PURPLE_BG = colors.tintPurple;

function meta(h: ProfileHome) {
  const p = [
    h.has_dask ? `DASK${h.dask_expiry ? ` · ${isoToTr(h.dask_expiry)}` : ''}` : 'DASK yok',
    h.has_konut ? `Konut${h.konut_expiry ? ` · ${isoToTr(h.konut_expiry)}` : ''}` : null,
  ];
  return p.filter(Boolean).join('  ·  ');
}

export default function KonutlarimScreen() {
  const { data: p, isLoading, error, refetch, isRefetching } = useProfile();
  const { send, withdraw, sending, cancelling, error: reqErr, setError } = useSectionRequest();
  const [edit, setEdit] = useState<number | 'new' | null>(null);

  if (isLoading) return <Loading />;
  if (error || !p) return <ErrorView message={(error as Error)?.message ?? 'Bilgiler alınamadı.'} onRetry={refetch} />;

  const pending = p.pending.homes;
  const close = () => {
    setEdit(null);
    setError(null);
  };

  const submit = (v: FormValues): string | void => {
    const uavt = (v.uavt_code as string | null) ?? null;
    if (uavt && !/^\d{10}$/.test(uavt)) return 'UAVT adres kodu 10 haneli olmalı.';
    const item: ProfileHome = {
      uavt_code: uavt,
      has_dask: v.has_dask ? 1 : 0,
      dask_expiry: v.has_dask ? ((v.dask_expiry as string) ?? null) : null,
      has_konut: v.has_konut ? 1 : 0,
      konut_expiry: v.has_konut ? ((v.konut_expiry as string) ?? null) : null,
    };
    const list = [...p.homes];
    if (edit === 'new') list.push(item);
    else if (typeof edit === 'number') list[edit] = item;
    void send('homes', list, close);
  };

  return (
    <ProfileScreen title="Konutlarım" sub="Konutlarınızın adres kodunu ve sigorta durumunu güncel tutun; DASK yenilemesi yaklaşınca temsilciniz sizi arar." refreshing={isRefetching} onRefresh={() => void refetch()}>
      <PendingBanner request={pending} onCancel={() => pending && withdraw(pending.id)} cancelling={cancelling} />
      <View style={{ gap: 10 }}>
        {p.homes.map((h, i) => (
          <ItemCard
            key={`${h.uavt_code ?? 'konut'}-${i}`}
            icon="home"
            tint={PURPLE_BG}
            color={PURPLE}
            title={h.uavt_code ? `UAVT ${h.uavt_code}` : `Konut ${i + 1}`}
            meta={meta(h)}
            onEdit={pending ? undefined : () => setEdit(i)}
            onRemove={pending ? undefined : () => confirmRemove(h.uavt_code ? `UAVT ${h.uavt_code}` : `Konut ${i + 1}`, () => void send('homes', p.homes.filter((_, j) => j !== i)))}
          />
        ))}
        <AddButton label="Konut ekle" onPress={() => setEdit('new')} disabled={!!pending} />
      </View>
      <Button label="UAVT kodumu nereden bulurum?" variant="sand" icon="search" onPress={() => void Linking.openURL('https://adres.nvi.gov.tr/VatandasIslemleri/AdresSorgu')} />

      {edit !== null ? (
        <FormSheet
          visible
          title={edit === 'new' ? 'Konut ekle' : 'Konutum'}
          fields={FIELDS}
          initial={edit === 'new' ? {} : (p.homes[edit] as unknown as FormValues)}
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
