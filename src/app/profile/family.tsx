/** Ailem — eş, çocuklar, evcil hayvanlar. Her değişiklik temsilci onayına gider. */
import { useState } from 'react';
import { View } from 'react-native';

import { useProfile } from '../../api/hooks';
import type { ProfilePerson, ProfilePet, RequestSection } from '../../api/types';
import { AddButton, FormSheet, GENDER_OPTIONS, ItemCard, PendingBanner, ProfileScreen, genderLabel, isoToTr, type FormField, type FormValues } from '../../components/profile';
import { ErrorView, Loading, T } from '../../components/ui';
import { colors } from '../../theme';
import { confirmRemove, useSectionRequest } from '../../utils/useProfileSave';

const PERSON: FormField[] = [
  { key: 'name', label: 'Ad Soyad', kind: 'text', autoCapitalize: 'words' },
  { key: 'tc_identity', label: 'T.C. Kimlik No (isteğe bağlı)', kind: 'text', keyboard: 'number-pad', maxLength: 11, autoCapitalize: 'none' },
  { key: 'birth_date', label: 'Doğum tarihi', kind: 'date' },
  { key: 'gender', label: 'Cinsiyet', kind: 'choice', options: GENDER_OPTIONS },
];
const PET: FormField[] = [
  { key: 'name', label: 'Adı', kind: 'text', autoCapitalize: 'words' },
  { key: 'type', label: 'Türü', kind: 'choice', options: [{ value: 'Kedi', label: 'Kedi' }, { value: 'Köpek', label: 'Köpek' }, { value: 'Diğer', label: 'Diğer' }] },
  { key: 'breed', label: 'Cinsi', kind: 'text', autoCapitalize: 'words' },
  { key: 'age', label: 'Yaşı', kind: 'text', keyboard: 'number-pad', maxLength: 2 },
];

type Edit = { section: 'spouse' | 'children' | 'pets'; index: number | null } | null;

function age(iso: string | null) {
  if (!iso) return null;
  const b = new Date(iso);
  const n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a >= 0 ? `${a} yaş` : null;
}
const personMeta = (x: ProfilePerson) => [isoToTr(x.birth_date) || null, age(x.birth_date), genderLabel(x.gender), x.tc_identity ? 'TC kayıtlı' : null].filter(Boolean).join(' · ') || 'Bilgi eksik';

function validPerson(v: FormValues): string | void {
  if (!v.name) return 'Ad soyad boş bırakılamaz.';
  const tc = v.tc_identity as string | null;
  if (tc && !tc.includes('*') && !/^[1-9]\d{10}$/.test(tc)) return 'T.C. Kimlik No 11 haneli olmalı.';
}

export default function AilemScreen() {
  const { data: p, isLoading, error, refetch, isRefetching } = useProfile();
  const { send, withdraw, sending, cancelling, error: reqErr, setError } = useSectionRequest();
  const [edit, setEdit] = useState<Edit>(null);

  if (isLoading) return <Loading />;
  if (error || !p) return <ErrorView message={(error as Error)?.message ?? 'Bilgiler alınamadı.'} onRetry={refetch} />;

  const close = () => {
    setEdit(null);
    setError(null);
  };
  const pending = (s: RequestSection) => p.pending[s];
  const banner = (s: RequestSection) => <PendingBanner request={pending(s)} onCancel={() => pending(s) && withdraw(pending(s)!.id)} cancelling={cancelling} />;

  const toPerson = (v: FormValues): ProfilePerson => ({ name: String(v.name), tc_identity: (v.tc_identity as string) ?? null, birth_date: (v.birth_date as string) ?? null, gender: (v.gender as ProfilePerson['gender']) ?? null });
  const toPet = (v: FormValues): ProfilePet => ({ name: String(v.name), type: (v.type as string) ?? null, breed: (v.breed as string) ?? null, age: (v.age as string) ?? null });

  const submit = (v: FormValues): string | void => {
    if (!edit) return;
    if (edit.section === 'pets') {
      if (!v.name) return 'Adı boş bırakılamaz.';
      const list = [...p.pets];
      if (edit.index === null) list.push(toPet(v));
      else list[edit.index] = toPet(v);
      return void send('pets', list, close);
    }
    const err = validPerson(v);
    if (err) return err;
    if (edit.section === 'spouse') return void send('spouse', toPerson(v), close);
    const list = [...p.children];
    if (edit.index === null) list.push(toPerson(v));
    else list[edit.index] = toPerson(v);
    void send('children', list, close);
  };

  const current: FormValues =
    edit?.section === 'spouse'
      ? ((p.spouse ?? {}) as FormValues)
      : edit?.section === 'children' && edit.index !== null
        ? (p.children[edit.index] as unknown as FormValues)
        : edit?.section === 'pets' && edit.index !== null
          ? (p.pets[edit.index] as unknown as FormValues)
          : {};

  const label = (t: string) => (
    <T weight="extrabold" size={12} color={colors.goldText} style={{ letterSpacing: 1.2, marginTop: 6, marginHorizontal: 4 }}>
      {t}
    </T>
  );

  return (
    <ProfileScreen title="Ailem" sub="Aile bireylerinizi güncel tutun; sağlık ve diğer tekliflerde temsilciniz bu bilgileri kullanır. Değişiklikler temsilci onayıyla işlenir." refreshing={isRefetching} onRefresh={() => void refetch()}>
      {label('EŞİM')}
      {banner('spouse')}
      {p.spouse ? (
        <ItemCard
          icon="user"
          tint={colors.infoBg}
          color={colors.navyRaised}
          title={p.spouse.name}
          meta={personMeta(p.spouse)}
          onEdit={pending('spouse') ? undefined : () => setEdit({ section: 'spouse', index: null })}
          onRemove={pending('spouse') ? undefined : () => confirmRemove(p.spouse!.name, () => void send('spouse', null))}
        />
      ) : (
        <AddButton label="Eşimi ekle" onPress={() => setEdit({ section: 'spouse', index: null })} disabled={!!pending('spouse')} />
      )}

      {label('ÇOCUKLARIM')}
      {banner('children')}
      <View style={{ gap: 10 }}>
        {p.children.map((c, i) => (
          <ItemCard
            key={`${c.name}-${i}`}
            icon="user"
            tint={colors.okBg}
            color={colors.okText}
            title={c.name}
            meta={personMeta(c)}
            onEdit={pending('children') ? undefined : () => setEdit({ section: 'children', index: i })}
            onRemove={pending('children') ? undefined : () => confirmRemove(c.name, () => void send('children', p.children.filter((_, j) => j !== i)))}
          />
        ))}
        <AddButton label="Çocuk ekle" onPress={() => setEdit({ section: 'children', index: null })} disabled={!!pending('children')} />
      </View>

      {label('EVCİL HAYVANLARIM')}
      {banner('pets')}
      <View style={{ gap: 10 }}>
        {p.pets.map((x, i) => (
          <ItemCard
            key={`${x.name}-${i}`}
            icon="heart"
            tint={colors.sand}
            color={colors.goldText}
            title={x.name}
            meta={[x.type, x.breed, x.age ? `${x.age} yaş` : null].filter(Boolean).join(' · ') || 'Bilgi eksik'}
            onEdit={pending('pets') ? undefined : () => setEdit({ section: 'pets', index: i })}
            onRemove={pending('pets') ? undefined : () => confirmRemove(x.name, () => void send('pets', p.pets.filter((_, j) => j !== i)))}
          />
        ))}
        <AddButton label="Evcil hayvan ekle" onPress={() => setEdit({ section: 'pets', index: null })} disabled={!!pending('pets')} />
      </View>

      {edit ? (
        <FormSheet
          visible
          title={edit.section === 'spouse' ? 'Eşim' : edit.section === 'children' ? (edit.index === null ? 'Çocuk ekle' : 'Çocuğum') : edit.index === null ? 'Evcil hayvan ekle' : 'Evcil hayvanım'}
          note={edit.section === 'pets' ? undefined : 'Kimlik numarası gizlilik için kısmen gösterilir; değiştirmeyecekseniz olduğu gibi bırakın.'}
          fields={edit.section === 'pets' ? PET : PERSON}
          initial={current}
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
