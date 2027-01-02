import { useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useQuotePrefill, useQuoteProducts, useQuoteRequest, useRequestQuote, useSelectOffer, useUploadDocument } from '../../api/hooks';
import type { CustomerDocument, DocType, QuoteResult } from '../../api/types';
import { DocumentSheet, docLabel } from '../../components/DocumentSheet';
import { Icon } from '../../components/Icon';
import { FormScroll, KeyboardArea } from '../../components/Keyboard';
import { ScreenTitle } from '../../components/ScreenTitle';
import { Button, Card, EmptyView, ErrorView, Loading, T, Watermark } from '../../components/ui';
import { colors, fonts } from '../../theme';
import { formatDate, formatTL } from '../../utils/format';
import { useTabSpace } from '../../utils/tabSpace';

/** Ön doldurma alanlarının okunur adları */
const FIELD_LABELS: Record<string, string> = {
  tc: 'TC kimlik',
  tc_masked: 'TC kimlik',
  birth_date: 'Doğum tarihi',
  gender: 'Cinsiyet',
  city: 'İl',
  district: 'İlçe',
  plate: 'Plaka',
  license_serial: 'Ruhsat seri no',
  brand: 'Marka',
  model: 'Model',
  model_year: 'Model yılı',
  uavt_code: 'Adres kodu (UAVT)',
  gross_area: 'Brüt alan (m²)',
  building_year: 'Bina yapım yılı',
  floor_count: 'Kat sayısı',
};

/** Ürüne göre önerilen belge */
const SUGGESTED_DOC: Record<string, { type: DocType; hint: string }> = {
  kasko: { type: 'ruhsat', hint: 'Araç ruhsatı' },
  trafik: { type: 'ruhsat', hint: 'Araç ruhsatı' },
  konut: { type: 'tapu', hint: 'Tapu ya da kira sözleşmesi' },
  dask: { type: 'tapu', hint: 'Tapu' },
  tamamlayici: { type: 'kimlik', hint: 'Kimlik' },
  ozel_saglik: { type: 'kimlik', hint: 'Kimlik' },
  seyahat: { type: 'kimlik', hint: 'Kimlik ya da pasaport' },
};

/** Sunucunun kabul ettiği değerlerin okunur hâli */
const GENDER: Record<string, string> = { male: 'Erkek', female: 'Kadın', erkek: 'Erkek', kadin: 'Kadın', kadın: 'Kadın' };

/** Müşterinin uygulamadan tamamlayabileceği alanlar (kayıtta yoksa); diğerlerini temsilci tamamlar */
const EDITABLE = ['tc', 'birth_date', 'gender'] as const;
type Editable = (typeof EDITABLE)[number];

const label = (k: string) => FIELD_LABELS[k] ?? k;
const shown = (k: string, v: string) => (k === 'birth_date' ? formatDate(v) : k === 'gender' ? (GENDER[v.toLowerCase()] ?? v) : v);

/** Sunucu mesajındaki ham alan adlarını Türkçe etiketlere çevirir ("birth_date" → "Doğum tarihi") */
const humanize = (msg: string) => msg.replace(/\b[a-z]+(?:_[a-z]+)+\b|\btc\b|\bplate\b|\bgender\b/g, (k) => FIELD_LABELS[k] ?? k);

/** "12.04.1988" → "1988-04-12"; geçersizse null */
function parseTrDate(v: string): string | null {
  const m = v.trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d || y < 1900 || dt > new Date()) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export default function QuoteScreen() {
  const tabSpace = useTabSpace();
  const products = useQuoteProducts();
  const [type, setType] = useState('');
  const prefill = useQuotePrefill(type);
  const quote = useRequestQuote();
  const select = useSelectOffer();
  const [result, setResult] = useState<QuoteResult | null>(null);
  const [sentIndex, setSentIndex] = useState<number | null>(null);
  const [extra, setExtra] = useState<Partial<Record<Editable, string>>>({});
  const [askedRep, setAskedRep] = useState(false);
  const quoteRequest = useQuoteRequest();
  const upload = useUploadDocument();
  const [sheet, setSheet] = useState(false);
  const [attached, setAttached] = useState<CustomerDocument[]>([]);
  const [note, setNote] = useState('');

  const pick = (code: string) => {
    setType(code);
    setResult(null);
    setSentIndex(null);
    setExtra({});
    setAskedRep(false);
    setAttached([]);
    setNote('');
    quote.reset();
  };

  const fetchPrices = () => {
    if (!type || !prefill.data) return;
    const add: Record<string, string> = {};
    for (const k of editableMissing) {
      const v = (extra[k] ?? '').trim();
      if (k === 'birth_date') {
        const iso = parseTrDate(v);
        if (!iso) {
          Alert.alert('Doğum tarihi', 'Doğum tarihinizi GG.AA.YYYY biçiminde girin (örn. 12.04.1988).');
          return;
        }
        add.birth_date = iso;
      } else if (k === 'tc') {
        if (!/^[1-9]\d{10}$/.test(v)) {
          Alert.alert('TC kimlik', 'TC kimlik numaranızı 11 hane olarak girin.');
          return;
        }
        add.tc = v;
      } else if (k === 'gender') {
        if (!v) {
          Alert.alert('Cinsiyet', 'Lütfen cinsiyet seçin.');
          return;
        }
        add.gender = v;
      }
    }
    quote.mutate(
      { type, fields: { ...prefill.data.fields, ...add } },
      { onSuccess: (r) => setResult(r), onError: (e) => Alert.alert('Fiyat alınamadı', humanize((e as Error).message)) },
    );
  };

  const askRep = () => {
    const eksik = otherMissing.map(label).join(', ');
    const metin = [note.trim(), eksik ? `Uygulamada eksik görünen bilgiler: ${eksik}.` : ''].filter(Boolean).join(' ');
    quoteRequest.mutate(
      { type, note: metin, document_ids: attached.map((d) => d.id) },
      {
        onSuccess: () => {
          setAskedRep(true);
          Alert.alert('Talebiniz iletildi', 'Temsilciniz belgelerinizi inceleyip teklifinizi hazırlayacak.');
        },
        onError: (e) => Alert.alert('Gönderilemedi', (e as Error).message),
      },
    );
  };

  const sendOffer = (index: number) => {
    if (!result) return;
    select.mutate(
      { requestId: result.request_id, index },
      {
        onSuccess: () => {
          setSentIndex(index);
          Alert.alert('Temsilcinize iletildi', 'Temsilciniz poliçeleştirme için sizinle iletişime geçecek.');
        },
        onError: (e) => Alert.alert('Gönderilemedi', (e as Error).message),
      },
    );
  };

  const fields = Object.entries(prefill.data?.fields ?? {}).filter(([, v]) => v);
  const missing = prefill.data?.missing ?? [];
  const editableMissing = missing.filter((m): m is Editable => (EDITABLE as readonly string[]).includes(m));
  const otherMissing = missing.filter((m) => !(EDITABLE as readonly string[]).includes(m));
  const rows: (typeof products.data)[] = [];
  (products.data ?? []).forEach((p, i) => {
    if (i % 2 === 0) rows.push([p]);
    else rows[rows.length - 1]!.push(p);
  });
  const bestIndex = result ? Math.max(0, result.offers.findIndex((o) => o.best)) : 0;

  return (
    <KeyboardArea>
      <Watermark />
      <ScreenTitle title="Teklif Al" sub="Birkaç saniyede, birden çok şirketten" />
      {products.isLoading ? (
        <Loading />
      ) : products.error || !products.data ? (
        <ErrorView message={(products.error as Error)?.message ?? 'Ürünler alınamadı.'} onRetry={products.refetch} />
      ) : (
        <FormScroll contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: tabSpace, gap: 14 }}>
          <View style={{ gap: 10 }} accessibilityRole="radiogroup" accessibilityLabel="Sigorta türü">
            {rows.map((row, ri) => (
              <View key={ri} style={{ flexDirection: 'row', gap: 10 }}>
                {row!.map((p) => {
                  const on = p.code === type;
                  return (
                    <Pressable
                      key={p.code}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on, disabled: !p.enabled }}
                      disabled={!p.enabled}
                      onPress={() => pick(p.code)}
                      style={[styles.type, on && styles.typeOn, !p.enabled && { opacity: 0.45 }]}
                    >
                      <T weight="extrabold" size={14} color={on ? '#FFFFFF' : colors.text} numberOfLines={1}>
                        {p.label}
                      </T>
                      <T weight="semibold" size={11} color={on ? colors.gold : colors.muted} numberOfLines={2} style={{ lineHeight: 15 }}>
                        {p.enabled ? p.sub : 'Temsilcinizden teklif'}
                      </T>
                    </Pressable>
                  );
                })}
                {row!.length === 1 ? <View style={{ flex: 1 }} /> : null}
              </View>
            ))}
          </View>

          {!type ? (
            <EmptyView
              title="Türü seçin, fiyatları getirelim"
              body="Fiyatlar anlaşmalı sigorta şirketlerinden anlık alınır. Seçtiğiniz teklif temsilcinize iletilir."
            />
          ) : prefill.isLoading ? (
            <Loading />
          ) : prefill.error ? (
            <ErrorView message={(prefill.error as Error).message} onRetry={prefill.refetch} />
          ) : (
            <>
              <Card style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Icon name={missing.length ? 'warning' : 'check'} size={18} color={missing.length ? colors.warnText : colors.okText} strokeWidth={2.4} />
                  <T weight="extrabold" size={13}>
                    {missing.length ? 'Bazı bilgiler eksik' : 'Bilgileriniz hazır'}
                  </T>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 }}>
                  {fields.map(([k, v]) => (
                    <View key={k} style={{ width: '50%', gap: 2, paddingRight: 8 }}>
                      <T weight="semibold" size={12} color={colors.muted}>
                        {label(k)}
                      </T>
                      <T weight="extrabold" size={12}>
                        {v ? shown(k, v) : ''}
                      </T>
                    </View>
                  ))}
                </View>
                {editableMissing.length ? (
                  <View style={{ gap: 10, paddingTop: 4 }}>
                    <T size={12} color={colors.muted} style={{ lineHeight: 18 }}>
                      Fiyat için şu bilgileri tamamlayın:
                    </T>
                    {editableMissing.includes('birth_date') ? (
                      <View style={{ gap: 6 }}>
                        <T weight="semibold" size={12} color={colors.muted} nativeID="lbl-bd">Doğum tarihi</T>
                        <TextInput
                          accessibilityLabelledBy="lbl-bd"
                          value={extra.birth_date ?? ''}
                          onChangeText={(v) => setExtra((x) => ({ ...x, birth_date: v }))}
                          placeholder="GG.AA.YYYY"
                          placeholderTextColor={colors.placeholder}
                          keyboardType="numbers-and-punctuation"
                          maxLength={10}
                          style={styles.input}
                        />
                      </View>
                    ) : null}
                    {editableMissing.includes('tc') ? (
                      <View style={{ gap: 6 }}>
                        <T weight="semibold" size={12} color={colors.muted} nativeID="lbl-tc">TC kimlik numarası</T>
                        <TextInput
                          accessibilityLabelledBy="lbl-tc"
                          value={extra.tc ?? ''}
                          onChangeText={(v) => setExtra((x) => ({ ...x, tc: v.replace(/\D/g, '') }))}
                          placeholder="11 hane"
                          placeholderTextColor={colors.placeholder}
                          keyboardType="number-pad"
                          maxLength={11}
                          style={styles.input}
                        />
                      </View>
                    ) : null}
                    {editableMissing.includes('gender') ? (
                      <View style={{ gap: 6 }}>
                        <T weight="semibold" size={12} color={colors.muted}>Cinsiyet</T>
                        <View style={{ flexDirection: 'row', gap: 10 }} accessibilityRole="radiogroup">
                          {(['male', 'female'] as const).map((g) => {
                            const on = extra.gender === g;
                            return (
                              <Pressable
                                key={g}
                                accessibilityRole="radio"
                                accessibilityState={{ selected: on }}
                                onPress={() => setExtra((x) => ({ ...x, gender: g }))}
                                style={[styles.chip, on && styles.typeOn]}
                              >
                                <T weight="bold" size={13} color={on ? '#FFFFFF' : colors.text}>{GENDER[g]}</T>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    ) : null}
                    <T size={11} color={colors.muted} style={{ lineHeight: 16 }}>
                      Bu bilgiler yalnız fiyat sorgusu için kullanılır.
                    </T>
                  </View>
                ) : null}
                {otherMissing.length ? (
                  <T size={12} color={colors.muted} style={{ lineHeight: 18 }}>
                    {otherMissing.map(label).join(', ')} bilgisi kaydınızda yok. Anlık fiyat için temsilcinizin bu bilgiyi tamamlaması gerekiyor.
                  </T>
                ) : null}
              </Card>

              {result ? (
                <View style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 4 }}>
                    <T weight="extrabold" size={15} accessibilityRole="header">
                      {result.offers.length ? `${result.offers.length} teklif bulundu` : 'Anlık fiyat alınamadı'}
                    </T>
                    {result.offers.length ? (
                      <T weight="semibold" size={12} color={colors.muted}>
                        {result.is_estimate ? 'Tahmini · yıllık' : 'Yıllık brüt prim'}
                      </T>
                    ) : null}
                  </View>
                  {result.offers.length === 0 ? (
                    <T size={13} color={colors.muted} style={{ paddingHorizontal: 4, lineHeight: 19 }}>
                      Talebiniz temsilcinize iletildi; en uygun teklifi hazırlayıp size bildirecek.
                    </T>
                  ) : (
                    result.offers.map((o, i) => (
                      <Pressable
                        key={`${o.company}-${i}`}
                        accessibilityRole="button"
                        accessibilityLabel={`${o.company}, ${formatTL(o.price)}${o.best ? ', en uygun' : ''}. Temsilcime gönder`}
                        onPress={() => sendOffer(i)}
                        disabled={sentIndex !== null}
                        style={[styles.offer, o.best && { borderColor: colors.gold }, sentIndex === i && { backgroundColor: colors.okBg }]}
                      >
                        <View style={{ flex: 1, gap: 3 }}>
                          <T weight="extrabold" size={14}>
                            {o.company}
                          </T>
                          <T weight="semibold" size={12} color={colors.muted}>
                            {o.note}
                          </T>
                        </View>
                        <View style={{ alignItems: 'flex-end', gap: 3 }}>
                          <T weight="extrabold" size={17}>
                            {formatTL(o.price)}
                          </T>
                          {o.best ? (
                            <View style={{ backgroundColor: colors.gold, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                              <T weight="extrabold" size={10} style={{ letterSpacing: 0.4 }}>
                                EN UYGUN
                              </T>
                            </View>
                          ) : null}
                        </View>
                      </Pressable>
                    ))
                  )}
                </View>
              ) : null}

              {!result ? (
                <Card style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Icon name="upload" size={18} color={colors.goldText} />
                    <T weight="extrabold" size={13}>
                      Belgeyle teklif iste
                    </T>
                  </View>
                  <T size={12} color={colors.muted} style={{ lineHeight: 18 }}>
                    {SUGGESTED_DOC[type]
                      ? `${SUGGESTED_DOC[type].hint} fotoğrafını ekleyin; temsilciniz teklifinizi hazırlasın.`
                      : 'İlgili belgeleri ekleyin; temsilciniz teklifinizi hazırlasın.'}
                  </T>
                  {attached.map((d) => (
                    <View key={d.id} style={styles.attached}>
                      <Icon name={d.mime === 'application/pdf' ? 'doc' : 'image'} size={18} color={colors.goldText} />
                      <T weight="bold" size={13} style={{ flex: 1 }} numberOfLines={1}>
                        {docLabel(d.doc_type)}
                      </T>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${docLabel(d.doc_type)} belgesini çıkar`}
                        hitSlop={8}
                        onPress={() => setAttached((x) => x.filter((y) => y.id !== d.id))}
                      >
                        <Icon name="trash" size={18} color={colors.muted} />
                      </Pressable>
                    </View>
                  ))}
                  <Button
                    label={attached.length ? 'Bir belge daha ekle' : 'Belge ekle'}
                    icon="camera"
                    variant="sand"
                    height={46}
                    onPress={() => setSheet(true)}
                    loading={upload.isPending}
                  />
                  <TextInput
                    accessibilityLabel="Temsilcinize not"
                    value={note}
                    onChangeText={setNote}
                    placeholder="Notunuz (isteğe bağlı)"
                    placeholderTextColor={colors.placeholder}
                    multiline
                    maxLength={500}
                    style={[styles.input, { height: 72, paddingTop: 12, textAlignVertical: 'top' }]}
                  />
                  {attached.length || otherMissing.length ? null : (
                    <Button
                      label={askedRep ? 'Talebiniz iletildi' : 'Belgeyle teklif iste'}
                      icon={askedRep ? 'check' : 'send'}
                      variant={askedRep ? 'sand' : 'navy'}
                      height={46}
                      disabled
                    />
                  )}
                  {attached.length ? (
                    <Button
                      label={askedRep ? 'Talebiniz iletildi' : 'Belgeyle teklif iste'}
                      icon={askedRep ? 'check' : 'send'}
                      variant={askedRep ? 'sand' : 'navy'}
                      height={46}
                      disabled={askedRep}
                      onPress={askRep}
                      loading={quoteRequest.isPending}
                    />
                  ) : null}
                </Card>
              ) : null}

              {!result && otherMissing.length ? (
                <Button
                  label={askedRep ? 'Talebiniz temsilcinize iletildi' : 'Temsilcimden teklif iste'}
                  icon={askedRep ? 'check' : 'mail'}
                  variant={askedRep ? 'sand' : 'navy'}
                  disabled={askedRep}
                  onPress={askRep}
                  loading={quoteRequest.isPending}
                />
              ) : !result ? (
                <Button label="Fiyatları Getir" onPress={fetchPrices} loading={quote.isPending} />
              ) : result.offers.length && sentIndex === null ? (
                <Button label="En uygun teklifi temsilcime gönder" onPress={() => sendOffer(bestIndex)} loading={select.isPending} />
              ) : sentIndex !== null ? (
                <Button label="Temsilcinize iletildi" icon="check" variant="sand" disabled />
              ) : null}
              {quote.isPending ? (
                <T size={12} color={colors.muted} style={{ textAlign: 'center' }}>
                  Şirketlerden fiyat alınıyor; bu işlem bir dakikayı bulabilir.
                </T>
              ) : null}
            </>
          )}
        </FormScroll>
      )}
      <DocumentSheet
        visible={sheet}
        initialType={SUGGESTED_DOC[type]?.type ?? 'diger'}
        onClose={() => setSheet(false)}
        onPicked={(file, docType) =>
          upload.mutate(
            { file, docType, title: docLabel(docType) },
            {
              onSuccess: (d) => setAttached((x) => [...x, d]),
              onError: (e) => Alert.alert('Yüklenemedi', (e as Error).message),
            },
          )
        }
      />
    </KeyboardArea>
  );
}

const styles = StyleSheet.create({
  type: {
    flex: 1,
    minHeight: 76,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: 'center',
    gap: 3,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.sandBorder,
  },
  typeOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  attached: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.sand, borderRadius: 12, paddingHorizontal: 12, height: 44 },
  chip: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.sandBorder,
  },
  input: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.sand,
    paddingHorizontal: 14,
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.text,
  },
  offer: {
    backgroundColor: colors.card,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
});
