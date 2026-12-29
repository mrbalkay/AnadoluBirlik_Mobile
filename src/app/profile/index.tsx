/** Bilgilerim — iletişim anında, kimlik bilgileri temsilci onayıyla. */
import { useState } from 'react';
import { Alert } from 'react-native';

import { useProfile, useSaveContact, useSaveDates } from '../../api/hooks';
import type { ProfileContact } from '../../api/types';
import { FieldRow, FormSheet, GENDER_OPTIONS, PendingBanner, ProfileScreen, Section, genderLabel, isoToTr, type FormField, type FormValues } from '../../components/profile';
import { Button, ErrorView, Loading } from '../../components/ui';
import { useSectionRequest } from '../../utils/useProfileSave';

type ContactKey = keyof ProfileContact;
const CONTACT: { key: ContactKey; label: string; field: FormField }[] = [
  { key: 'phone', label: 'Cep telefonu', field: { key: 'phone', label: 'Cep telefonu', kind: 'text', keyboard: 'phone-pad', placeholder: '05XX XXX XX XX', autoCapitalize: 'none' } },
  { key: 'email', label: 'E-posta', field: { key: 'email', label: 'E-posta', kind: 'text', keyboard: 'email-address', autoCapitalize: 'none' } },
  { key: 'address', label: 'Adres', field: { key: 'address', label: 'Adres', kind: 'text', multiline: true } },
  { key: 'city', label: 'İl', field: { key: 'city', label: 'İl', kind: 'text', autoCapitalize: 'words' } },
  { key: 'district', label: 'İlçe', field: { key: 'district', label: 'İlçe', kind: 'text', autoCapitalize: 'words' } },
  { key: 'occupation', label: 'Meslek', field: { key: 'occupation', label: 'Meslek', kind: 'text', autoCapitalize: 'sentences' } },
];

const IDENTITY_FIELDS: FormField[] = [
  { key: 'first_name', label: 'Ad', kind: 'text', autoCapitalize: 'words' },
  { key: 'last_name', label: 'Soyad', kind: 'text', autoCapitalize: 'words' },
  { key: 'tc_identity', label: 'T.C. Kimlik No', kind: 'text', keyboard: 'number-pad', maxLength: 11, autoCapitalize: 'none' },
  { key: 'birth_date', label: 'Doğum tarihi', kind: 'date' },
  { key: 'gender', label: 'Cinsiyet', kind: 'choice', options: GENDER_OPTIONS },
];

/** Telefonu okunur biçimde göster: +905321234541 → 0532 123 45 41 */
function phoneLabel(p: string | null) {
  if (!p) return null;
  const d = p.replace(/\D/g, '').replace(/^90/, '');
  return d.length === 10 ? `0${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}` : p;
}

export default function BilgilerimScreen() {
  const { data: p, isLoading, error, refetch, isRefetching } = useProfile();
  const save = useSaveContact();
  const { send, withdraw, sending, cancelling, error: reqErr, setError } = useSectionRequest();
  const saveDates = useSaveDates();
  const [edit, setEdit] = useState<ContactKey | 'identity' | 'license_expiry' | 'passport_expiry' | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);

  if (isLoading) return <Loading />;
  if (error || !p) return <ErrorView message={(error as Error)?.message ?? 'Bilgiler alınamadı.'} onRetry={refetch} />;

  const contactField = CONTACT.find((c) => c.key === edit);
  const close = () => {
    setEdit(null);
    setSaveErr(null);
    setError(null);
  };

  const submitContact = (v: FormValues) => {
    if (!contactField) return;
    setSaveErr(null);
    save.mutate(
      { [contactField.key]: v[contactField.key] } as Partial<ProfileContact>,
      {
        onSuccess: () => {
          close();
          Alert.alert('Güncellendi', `${contactField.label} kaydedildi. Temsilcinize bilgi verildi.`);
        },
        onError: (e) => setSaveErr((e as Error).message),
      },
    );
  };

  const submitDate = (key: 'license_expiry' | 'passport_expiry', v: FormValues) => {
    setSaveErr(null);
    saveDates.mutate(
      { [key]: (v[key] as string | null) ?? null },
      {
        onSuccess: () => {
          close();
          Alert.alert('Kaydedildi', 'Süresi dolmadan önce size hatırlatacağız.');
        },
        onError: (e) => setSaveErr((e as Error).message),
      },
    );
  };

  const submitIdentity = (v: FormValues) => {
    if (!v.first_name || !v.last_name) return 'Ad ve soyad boş bırakılamaz.';
    const tc = (v.tc_identity as string | null) ?? null;
    if (tc && !tc.includes('*') && !/^[1-9]\d{10}$/.test(tc)) return 'T.C. Kimlik No 11 haneli olmalı.';
    void send('identity', { first_name: v.first_name, last_name: v.last_name, tc_identity: tc, birth_date: v.birth_date, gender: v.gender }, close);
  };

  return (
    <ProfileScreen title="Bilgilerim" sub="İletişim bilgileriniz anında, kimlik bilgileriniz temsilci onayıyla güncellenir." refreshing={isRefetching} onRefresh={() => void refetch()}>
      <Section title="İletişim" tag="Anında güncellenir" tagTone="ok">
        {CONTACT.map((c, i) => (
          <FieldRow key={c.key} label={c.label} value={c.key === 'phone' ? phoneLabel(p.contact.phone) : p.contact[c.key]} onPress={() => setEdit(c.key)} last={i === CONTACT.length - 1} />
        ))}
      </Section>

      {p.dates ? (
        <Section title="Belge geçerlilik tarihleri" tag="Hatırlatma için" tagTone="ok" footer="Süresi dolmadan 30, 7 ve 1 gün önce bildirim gönderilir.">
          <FieldRow label="Ehliyet bitiş tarihi" value={isoToTr(p.dates.license_expiry) || null} onPress={() => setEdit('license_expiry')} />
          <FieldRow label="Pasaport bitiş tarihi" value={isoToTr(p.dates.passport_expiry) || null} onPress={() => setEdit('passport_expiry')} last />
        </Section>
      ) : null}

      <PendingBanner request={p.pending.identity} onCancel={() => p.pending.identity && withdraw(p.pending.identity.id)} cancelling={cancelling} />
      <Section title="Kimlik" tag="Temsilci onayıyla" footer="Bu alanlar poliçelerinizi etkiler. Değişiklik talebiniz temsilcinize gider, onaylanınca güncellenir.">
        <FieldRow label="Ad Soyad" value={`${p.identity.first_name} ${p.identity.last_name}`.trim()} />
        <FieldRow label="T.C. Kimlik No" value={p.identity.tc_identity} />
        <FieldRow label="Doğum tarihi" value={isoToTr(p.identity.birth_date) || null} />
        <FieldRow label="Cinsiyet" value={genderLabel(p.identity.gender)} last />
      </Section>
      <Button label="Kimlik bilgilerimi düzelt" variant="sand" icon="pencil" onPress={() => setEdit('identity')} disabled={!!p.pending.identity} />

      {contactField ? (
        <FormSheet
          visible
          title={contactField.label}
          fields={[contactField.field]}
          initial={p.contact as unknown as FormValues}
          submitLabel="Kaydet"
          saving={save.isPending}
          error={saveErr}
          onClose={close}
          onSubmit={submitContact}
        />
      ) : null}
      {edit === 'license_expiry' || edit === 'passport_expiry' ? (
        <FormSheet
          visible
          title={edit === 'license_expiry' ? 'Ehliyet bitiş tarihi' : 'Pasaport bitiş tarihi'}
          note="Tarihi silmek için alanı boş bırakıp kaydedin."
          fields={[{ key: edit, label: 'Bitiş tarihi', kind: 'date' }]}
          initial={(p.dates ?? {}) as unknown as FormValues}
          submitLabel="Kaydet"
          saving={saveDates.isPending}
          error={saveErr}
          onClose={close}
          onSubmit={(v) => submitDate(edit, v)}
        />
      ) : null}
      {edit === 'identity' ? (
        <FormSheet
          visible
          title="Kimlik bilgileri"
          note="Kimlik numaranız gizlilik için kısmen gösterilir; değiştirmeyecekseniz olduğu gibi bırakın."
          fields={IDENTITY_FIELDS}
          initial={p.identity as unknown as FormValues}
          submitLabel="Temsilcime gönder"
          saving={sending}
          error={reqErr}
          onClose={close}
          onSubmit={submitIdentity}
        />
      ) : null}
    </ProfileScreen>
  );
}
