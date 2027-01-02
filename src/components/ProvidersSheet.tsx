/**
 * Anlaşmalı hastaneler / servisler penceresi (CRM'de yüklü liste).
 * Sağlıkta liste CRM tarafından poliçenin network'üne göre süzülür.
 * Arama, il ve ilçe filtresi; her kurum için Ara ve Yol tarifi.
 */
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useProviders } from '../api/hooks';
import type { Provider, ProviderKind } from '../api/types';
import { colors, fonts, glass } from '../theme';
import { formatDate } from '../utils/format';
import { Icon } from './Icon';
import { KeyboardArea } from './Keyboard';
import { Badge, EmptyView, T } from './ui';
import { AmbientLight } from './AmbientLight';

type Props = {
  visible: boolean;
  onClose: () => void;
  policyId: number;
  kind: ProviderKind;
  subtitle: string;
};

function directions(p: Provider) {
  const q = p.lat != null && p.lng != null ? `${p.lat},${p.lng}` : `${p.name} ${p.address} ${p.district} ${p.city}`;
  const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  Linking.openURL(url).catch(() => Alert.alert('Harita açılamadı', p.address));
}

function call(phone: string) {
  Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`).catch(() => Alert.alert('Arama başlatılamadı', phone));
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <T weight="bold" size={13} color={on ? '#FFFFFF' : colors.text}>
        {label}
      </T>
    </Pressable>
  );
}

export function ProvidersSheet({ visible, onClose, policyId, kind, subtitle }: Props) {
  const insets = useSafeAreaInsets();
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [qInput, setQInput] = useState('');
  const [q, setQ] = useState('');

  // Arama kutusunu yazarken her harfte sorgu atmamak için kısa gecikme
  useEffect(() => {
    const t = setTimeout(() => setQ(qInput), 350);
    return () => clearTimeout(t);
  }, [qInput]);

  // Filtre (il, ilçe, arama) sorgu anahtarının parçası: değişince liste baştan yüklenir
  const query = useProviders(policyId, kind, { city, district, q }, visible);
  const { isFetching, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = query;
  const pages = query.data?.pages ?? [];
  const first = pages[0];
  const items: Provider[] = [];
  for (const pg of pages) for (const it of pg.items) if (!items.some((x) => x.id === it.id)) items.push(it);

  const title = kind === 'hospital' ? 'Anlaşmalı Hastaneler' : 'Anlaşmalı Servisler';
  const total = first?.pagination.total ?? 0;
  const cities = first?.cities ?? [];

  return (
    <Modal visible={visible} animationType="slide" presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'} statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardArea style={{ backgroundColor: colors.ivory, paddingTop: Platform.OS === 'ios' ? 12 : insets.top + 8 }}>
        <AmbientLight />
        <View style={styles.head}>
          <View style={{ flex: 1, gap: 2 }}>
            <T weight="extrabold" size={22} accessibilityRole="header">
              {title}
            </T>
            <T weight="semibold" size={12} color={colors.muted} numberOfLines={1}>
              {subtitle}
            </T>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Kapat" onPress={onClose} style={styles.close}>
            <T weight="bold" size={20}>
              ×
            </T>
          </Pressable>
        </View>

        <View style={{ paddingHorizontal: 16, gap: 10 }}>
          <View style={styles.search}>
            <Icon name="search" size={18} color={colors.muted} />
            <TextInput
              accessibilityLabel={kind === 'hospital' ? 'Hastane ara' : 'Servis ara'}
              value={qInput}
              onChangeText={setQInput}
              placeholder={kind === 'hospital' ? 'Hastane adı ara' : 'Servis ya da marka ara'}
              placeholderTextColor={colors.placeholder}
              style={styles.searchInput}
              returnKeyType="search"
              autoCorrect={false}
            />
          </View>
          {cities.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              <Chip label="Tüm iller" on={!city} onPress={() => { setCity(''); setDistrict(''); }} />
              {cities.map((c) => (
                <Chip key={c} label={c} on={city === c} onPress={() => { setCity(c); setDistrict(''); }} />
              ))}
            </ScrollView>
          ) : null}
          {city && (first?.districts.length ?? 0) > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              <Chip label="Tüm ilçeler" on={!district} onPress={() => setDistrict('')} />
              {first!.districts.map((d) => (
                <Chip key={d} label={d} on={district === d} onPress={() => setDistrict(d)} />
              ))}
            </ScrollView>
          ) : null}
          {first ? (
            <T size={12} color={colors.muted}>
              {total} kurum{first.updated_at ? ` · Liste güncelleme: ${formatDate(first.updated_at.slice(0, 10))}` : ''}
            </T>
          ) : null}
        </View>

        {error && !items.length ? (
          <View style={{ padding: 24, alignItems: 'center', gap: 12 }}>
            <T weight="bold" size={14} style={{ textAlign: 'center' }}>
              {(error as Error).message}
            </T>
            <Pressable accessibilityRole="button" onPress={() => void refetch()} style={styles.more}>
              <T weight="bold" size={13}>Tekrar dene</T>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(p) => String(p.id)}
            contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: insets.bottom + 24, flexGrow: 1 }}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              isFetching ? (
                <ActivityIndicator color={colors.text} style={{ marginTop: 32 }} />
              ) : (
                <EmptyView title="Kurum bulunamadı" body="Arama ya da il seçimini değiştirmeyi deneyin. Emin olamadığınızda temsilcinize sorabilirsiniz." />
              )
            }
            ListFooterComponent={
              hasNextPage ? (
                <Pressable accessibilityRole="button" onPress={() => void fetchNextPage()} disabled={isFetchingNextPage} style={styles.more}>
                  {isFetchingNextPage ? <ActivityIndicator color={colors.text} /> : <T weight="bold" size={13}>Daha fazla göster</T>}
                </Pressable>
              ) : undefined
            }
            renderItem={({ item: p }) => (
              <View style={styles.card}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                  <T weight="extrabold" size={15} style={{ flex: 1 }}>
                    {p.name}
                  </T>
                  {p.type ? <Badge label={p.type} tone="info" /> : null}
                </View>
                <T weight="semibold" size={12} color={colors.muted}>
                  {[p.district, p.city].filter(Boolean).join(' / ')}
                </T>
                {p.address ? (
                  <T size={12} color={colors.muted} style={{ lineHeight: 17 }}>
                    {p.address}
                  </T>
                ) : null}
                {p.brands ? (
                  <T size={12} color={colors.text}>
                    Markalar: {p.brands}
                  </T>
                ) : null}
                <View style={{ flexDirection: 'row', gap: 8, paddingTop: 4 }}>
                  {p.phone ? (
                    <Pressable accessibilityRole="button" accessibilityLabel={`${p.name} ara`} onPress={() => call(p.phone!)} style={[styles.action, { backgroundColor: colors.navy }]}>
                      <Icon name="phone" size={16} color="#FFFFFF" />
                      <T weight="bold" size={13} color="#FFFFFF">Ara</T>
                    </Pressable>
                  ) : null}
                  <Pressable accessibilityRole="button" accessibilityLabel={`${p.name} yol tarifi`} onPress={() => directions(p)} style={[styles.action, { backgroundColor: colors.sand }]}>
                    <Icon name="pin" size={16} color={colors.text} />
                    <T weight="bold" size={13}>Yol tarifi</T>
                  </Pressable>
                </View>
              </View>
            )}
          />
        )}
      </KeyboardArea>
    </Modal>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 12, gap: 12 },
  close: { width: 40, height: 40, borderRadius: 20, ...glass.round, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: 12 },
  searchInput: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: colors.text },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  card: { ...glass.card, borderRadius: 18, padding: 14, gap: 4 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: 12 },
  more: { height: 44, borderRadius: 14, ...glass.card, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});
