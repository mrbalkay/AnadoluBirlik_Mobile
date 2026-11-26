import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useQuotePrefill, useQuoteProducts, useRequestQuote, useSelectOffer } from '../../api/hooks';
import type { QuoteResult } from '../../api/types';
import { Icon } from '../../components/Icon';
import { ScreenTitle } from '../../components/ScreenTitle';
import { Button, Card, EmptyView, ErrorView, Loading, T, Watermark } from '../../components/ui';
import { colors } from '../../theme';
import { formatDate, formatTL } from '../../utils/format';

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

export default function QuoteScreen() {
  const products = useQuoteProducts();
  const [type, setType] = useState('');
  const prefill = useQuotePrefill(type);
  const quote = useRequestQuote();
  const select = useSelectOffer();
  const [result, setResult] = useState<QuoteResult | null>(null);
  const [sentIndex, setSentIndex] = useState<number | null>(null);

  const pick = (code: string) => {
    setType(code);
    setResult(null);
    setSentIndex(null);
    quote.reset();
  };

  const fetchPrices = () => {
    if (!type || !prefill.data) return;
    quote.mutate(
      { type, fields: prefill.data.fields },
      { onSuccess: (r) => setResult(r), onError: (e) => Alert.alert('Fiyat alınamadı', (e as Error).message) },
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
  const bestIndex = result ? Math.max(0, result.offers.findIndex((o) => o.best)) : 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.ivory }}>
      <Watermark />
      <ScreenTitle title="Teklif Al" sub="Birkaç saniyede, birden çok şirketten" />
      {products.isLoading ? (
        <Loading />
      ) : products.error || !products.data ? (
        <ErrorView message={(products.error as Error)?.message ?? 'Ürünler alınamadı.'} onRetry={products.refetch} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 14 }}>
          <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel="Sigorta türü">
            {products.data.map((p) => {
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
                  <T weight="extrabold" size={14} color={on ? '#FFFFFF' : colors.navy}>
                    {p.label}
                  </T>
                  <T weight="semibold" size={11} color={on ? colors.gold : colors.muted}>
                    {p.enabled ? p.sub : 'Temsilciden'}
                  </T>
                </Pressable>
              );
            })}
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
                        {FIELD_LABELS[k] ?? k}
                      </T>
                      <T weight="extrabold" size={12}>
                        {k === 'birth_date' && v ? formatDate(v) : v}
                      </T>
                    </View>
                  ))}
                </View>
                {missing.length ? (
                  <T size={12} color={colors.muted} style={{ lineHeight: 18 }}>
                    Eksik bilgiler ({missing.map((m) => FIELD_LABELS[m] ?? m).join(', ')}) için temsilciniz sizinle iletişime geçecek. Yine de fiyat isteyebilirsiniz.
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
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  type: {
    width: '31.4%',
    height: 64,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: colors.sandBorder,
  },
  typeOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  offer: {
    backgroundColor: '#FFFFFF',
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
