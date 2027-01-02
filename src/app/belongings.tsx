/**
 * Evimdeki eşyalar — fotoğraf, fatura ve fiyatıyla eşya listesi. Yalnız müşteri görür; hasar
 * bildirirken seçilenler (claims/new) temsilciye gider.
 */
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { authImage } from '../api/client';
import { useAddBelongingPhoto, useBelongings, useDeleteBelonging, useDeleteBelongingPhoto, usePolicies, useSaveBelonging } from '../api/hooks';
import type { Belonging, Room } from '../api/types';
import { DocumentSheet } from '../components/DocumentSheet';
import { Icon } from '../components/Icon';
import { AddButton, FormSheet, ProfileScreen, Section, type FormField, type FormValues } from '../components/profile';
import { Button, ErrorView, Loading, T } from '../components/ui';
import { colors, glass } from '../theme';
import { isoDay } from '../utils/accident';
import { MAX_PHOTOS, ROOMS, byRoom, totalValue } from '../utils/belongings';
import { parseAmount } from '../utils/expenses';
import { formatDate, formatTL } from '../utils/format';
import { AmbientLight } from '../components/AmbientLight';

const FIELDS: FormField[] = [
  { key: 'name', label: 'Eşya', kind: 'text', placeholder: 'Örn. Televizyon', maxLength: 80 },
  { key: 'room', label: 'Oda', kind: 'choice', options: ROOMS },
  { key: 'brand', label: 'Marka / model (isteğe bağlı)', kind: 'text', maxLength: 80 },
  { key: 'price', label: 'Fiyatı, TL (isteğe bağlı)', kind: 'text', placeholder: '42.000', maxLength: 14 },
  { key: 'purchased_at', label: 'Alış tarihi (isteğe bağlı)', kind: 'date' },
  { key: 'serial_no', label: 'Seri no (isteğe bağlı)', kind: 'text', autoCapitalize: 'characters', maxLength: 60 },
];

const source = (x: Belonging, f: Belonging['photos'][number]) => (f.uri ? { uri: f.uri } : { ...authImage(`belongings/${x.id}/photos/${f.id}`), cacheKey: `esya-${f.id}` });

export default function EsyalarScreen() {
  const { data, isLoading, error, refetch, isRefetching } = useBelongings();
  const policies = usePolicies('active');
  const save = useSaveBelonging();
  const del = useDeleteBelonging();
  const addPhoto = useAddBelongingPhoto();
  const delPhoto = useDeleteBelongingPhoto();
  const [form, setForm] = useState<{ id?: number; values: FormValues } | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [camera, setCamera] = useState<{ id: number; kind: 'item' | 'invoice' } | null>(null);

  if (isLoading) return <Loading />;
  if (error || !data) {
    return (
      <ProfileScreen title="Evimdeki eşyalar">
        <ErrorView message={(error as Error)?.message ?? 'Eşyalar alınamadı.'} onRetry={refetch} />
      </ProfileScreen>
    );
  }

  const total = totalValue(data);
  const home = (policies.data ?? []).find((p) => p.type_code === 'KNT');
  const oops = (e: unknown) => Alert.alert('Olmadı', (e as Error).message);

  const submit = (v: FormValues): string | void => {
    if (!v.name) return 'Eşyanın adını yazın.';
    const price = v.price ? parseAmount(String(v.price)) : null;
    if (v.price && !price) return 'Fiyatı 42.000 biçiminde yazın.';
    const date = (v.purchased_at as string | null) ?? null;
    if (date && date > isoDay(new Date())) return 'Alış tarihi bugünden sonra olamaz.';
    save.mutate(
      { id: form?.id, name: String(v.name), room: (v.room as Room | null) ?? 'other', brand: (v.brand as string | null) ?? null, serial_no: (v.serial_no as string | null) ?? null, price, purchased_at: date },
      { onSuccess: (x) => { setForm(null); if (x) setOpen(x.id); } },
    );
  };
  const edit = (x: Belonging) => {
    save.reset();
    setForm({ id: x.id, values: { name: x.name, room: x.room, brand: x.brand, serial_no: x.serial_no, price: x.price !== null ? x.price.toLocaleString('tr-TR') : null, purchased_at: x.purchased_at } });
  };
  const remove = (x: Belonging) =>
    Alert.alert('Eşya silinsin mi?', `${x.name} ve fotoğrafları silinir.`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => del.mutate(x.id, { onError: oops }) },
    ]);
  const removePhoto = (x: Belonging, photo: number) =>
    Alert.alert('Fotoğraf silinsin mi?', undefined, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => delPhoto.mutate({ id: x.id, photo }, { onError: oops }) },
    ]);

  return (
    <ProfileScreen title="Evimdeki eşyalar" sub="Hırsızlık, yangın ya da su baskınında neyiniz olduğunu kanıtlayın." refreshing={isRefetching} onRefresh={() => void refetch()}>
      {data.length ? (
        <View style={styles.hero}>
          <AmbientLight tone="navy" />
          <T size={13} color={colors.onNavyMuted}>
            {`${data.length} eşyanın toplam değeri`}
          </T>
          <T weight="extrabold" size={30} color="#FFFFFF" numberOfLines={1} adjustsFontSizeToFit>
            {formatTL(total, { cents: false })}
          </T>
          {total > 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/ask',
                  params: { ...(home ? { policy: String(home.id) } : {}), text: `Evimdeki eşyaların toplam değeri yaklaşık ${formatTL(total, { cents: false })}. Poliçemdeki eşya bedeli yeterli mi?` },
                })
              }
              style={styles.ask}
            >
              <T weight="extrabold" size={13} color={colors.gold} style={{ flex: 1 }}>
                Eşya teminatım yeterli mi? Temsilcime sor
              </T>
              <Icon name="chevronRight" size={16} color={colors.gold} />
            </Pressable>
          ) : null}
        </View>
      ) : (
        <Section title="Nereden başlamalı?">
          <T size={14} color={colors.muted} style={{ lineHeight: 21, paddingVertical: 8 }}>
            Televizyon, bilgisayar, beyaz eşya ve takılardan başlayın. Bir fotoğraf ve fatura yeter.
          </T>
        </Section>
      )}

      <AddButton label="Eşya ekle" onPress={() => { save.reset(); setForm({ values: { room: 'living' } }); }} />

      {byRoom(data).map((r) => (
        <Section key={r.value} title={r.label}>
          {r.items.map((x, i) => {
            const on = open === x.id;
            const first = x.photos.find((f) => f.kind === 'item') ?? x.photos[0];
            const busy = addPhoto.isPending && addPhoto.variables?.id === x.id;
            return (
              <View key={x.id} style={i < r.items.length - 1 && styles.divider}>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => setOpen(on ? null : x.id)} style={styles.row}>
                  {first ? (
                    <Image source={source(x, first)} style={styles.thumb} contentFit="cover" accessibilityLabel={`${x.name} fotoğrafı`} />
                  ) : (
                    <View style={[styles.thumb, styles.empty]}>
                      <Icon name="camera" size={18} color={colors.goldText} />
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 2 }}>
                    <T weight="extrabold" size={15}>
                      {x.name}
                    </T>
                    <T size={12} color={colors.muted} numberOfLines={1}>
                      {[x.brand, x.photos.some((f) => f.kind === 'invoice') ? 'faturası var' : null].filter(Boolean).join(' · ') || 'Ayrıntı ekleyin'}
                    </T>
                  </View>
                  {x.price !== null ? (
                    <T weight="extrabold" size={14}>
                      {formatTL(x.price, { cents: false })}
                    </T>
                  ) : null}
                </Pressable>
                {on ? (
                  <View style={{ gap: 12, paddingBottom: 14 }}>
                    {x.serial_no || x.purchased_at ? (
                      <T size={13} color={colors.muted}>
                        {[x.serial_no ? `Seri no ${x.serial_no}` : null, x.purchased_at ? `Alış ${formatDate(x.purchased_at)}` : null].filter(Boolean).join(' · ')}
                      </T>
                    ) : null}
                    {x.photos.length ? (
                      <View style={styles.photos}>
                        {x.photos.map((f) => (
                          <Pressable key={f.id} accessibilityRole="button" accessibilityLabel={`${f.kind === 'invoice' ? 'Fatura' : 'Eşya'} fotoğrafı, silmek için dokunun`} onPress={() => removePhoto(x, f.id)} style={{ gap: 4 }}>
                            <Image source={source(x, f)} style={styles.photo} contentFit="cover" />
                            <T size={11} color={colors.muted} style={{ textAlign: 'center' }}>
                              {f.kind === 'invoice' ? 'Fatura' : 'Eşya'}
                            </T>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                    {x.photos.length < MAX_PHOTOS ? (
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Button label="Fotoğraf" icon="camera" variant="sand" height={44} style={{ flex: 1 }} loading={busy && addPhoto.variables?.kind === 'item'} disabled={busy} onPress={() => setCamera({ id: x.id, kind: 'item' })} />
                        <Button label="Fatura" icon="receipt" variant="sand" height={44} style={{ flex: 1 }} loading={busy && addPhoto.variables?.kind === 'invoice'} disabled={busy} onPress={() => setCamera({ id: x.id, kind: 'invoice' })} />
                      </View>
                    ) : null}
                    <View style={{ flexDirection: 'row', gap: 20 }}>
                      <Pressable accessibilityRole="button" accessibilityLabel={`${x.name} düzenle`} hitSlop={10} onPress={() => edit(x)} style={styles.link}>
                        <T weight="bold" size={13} color={colors.goldText}>
                          Düzenle
                        </T>
                      </Pressable>
                      <Pressable accessibilityRole="button" accessibilityLabel={`${x.name} sil`} hitSlop={10} onPress={() => remove(x)} style={styles.link}>
                        <T weight="bold" size={13} color={colors.warnText}>
                          Sil
                        </T>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </View>
            );
          })}
        </Section>
      ))}

      <T size={12} color={colors.muted} style={{ lineHeight: 18, paddingHorizontal: 4 }}>
        Bu listeyi yalnız siz görürsünüz. Hasar bildirirken seçtiğiniz eşyalar temsilcinize gider.
      </T>

      {form ? (
        <FormSheet visible title={form.id ? 'Eşyayı düzenle' : 'Eşya ekle'} fields={FIELDS} initial={form.values} submitLabel="Kaydet" saving={save.isPending} error={save.error ? (save.error as Error).message : null} onClose={() => setForm(null)} onSubmit={submit} />
      ) : null}
      <DocumentSheet
        visible={camera !== null}
        fixedType="diger"
        photosOnly
        title={camera?.kind === 'invoice' ? 'Fatura fotoğrafı' : 'Eşya fotoğrafı'}
        note="Fotoğrafı yalnız siz görürsünüz."
        onClose={() => setCamera(null)}
        onPicked={(file) => { if (camera) addPhoto.mutate({ ...camera, file }, { onError: oops }); }}
      />
    </ProfileScreen>
  );
}

const styles = StyleSheet.create({
  hero: { ...glass.navy, overflow: 'hidden', borderRadius: 20, padding: 18, gap: 4 },
  ask: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, marginTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)', paddingTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  thumb: { width: 48, height: 48, borderRadius: 12, backgroundColor: colors.sand },
  empty: { alignItems: 'center', justifyContent: 'center' },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photo: { width: 72, height: 72, borderRadius: 12, backgroundColor: colors.sand },
  link: { minHeight: 32, justifyContent: 'center' },
});
