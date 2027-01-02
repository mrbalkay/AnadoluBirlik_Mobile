import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';

import { usePolicies } from '../../api/hooks';
import { PolicyCard } from '../../components/PolicyCard';
import { ScreenTitle } from '../../components/ScreenTitle';
import { EmptyView, ErrorView, Loading, T, Watermark } from '../../components/ui';
import { colors } from '../../theme';
import { useTabSpace } from '../../utils/tabSpace';

const FILTERS = [
  { id: 'active', label: 'Aktif' },
  { id: 'expiring', label: 'Yaklaşan' },
  { id: 'past', label: 'Geçmiş' },
  { id: 'all', label: 'Tümü' },
] as const;

type F = (typeof FILTERS)[number]['id'];

export default function PoliciesScreen() {
  const tabSpace = useTabSpace();
  const [filter, setFilter] = useState<F>('active');
  const all = usePolicies('all');
  const list = (all.data ?? []).filter((p) =>
    filter === 'all'
      ? true
      : filter === 'active'
        ? p.status === 'active' || p.status === 'expiring'
        : filter === 'past'
          ? p.status === 'past' || p.status === 'cancelled'
          : p.status === 'expiring',
  );
  const activeCount = (all.data ?? []).filter((p) => p.status === 'active' || p.status === 'expiring').length;
  const pastCount = (all.data ?? []).length - activeCount;

  return (
    <View style={{ flex: 1 }}>
      <Watermark />
      <ScreenTitle title="Poliçelerim" sub={all.data ? `${activeCount} aktif · ${pastCount} geçmiş` : undefined} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20, paddingBottom: 12 }} accessibilityRole="tablist">
        {FILTERS.map((f) => {
          const on = f.id === filter;
          return (
            <Pressable
              key={f.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => setFilter(f.id)}
              style={{
                height: 38,
                paddingHorizontal: 16,
                borderRadius: 19,
                justifyContent: 'center',
                borderWidth: 1,
                borderColor: on ? colors.navy : colors.border,
                backgroundColor: on ? colors.navy : colors.card,
              }}
            >
              <T weight="bold" size={13} color={on ? '#FFFFFF' : colors.text}>
                {f.label}
              </T>
            </Pressable>
          );
        })}
      </View>
      {all.isLoading ? (
        <Loading />
      ) : all.error ? (
        <ErrorView message={(all.error as Error).message} onRetry={all.refetch} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(p) => String(p.id)}
          numColumns={2}
          columnWrapperStyle={{ gap: 12 }}
          renderItem={({ item, index }) => (
            <>
              <PolicyCard p={item} />
              {/* Tek kalan kart satırı kaplamasın */}
              {index === list.length - 1 && index % 2 === 0 ? <View style={{ flex: 1, paddingHorizontal: 12 }} /> : null}
            </>
          )}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: tabSpace, gap: 12, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={all.isRefetching} onRefresh={() => void all.refetch()} />}
          ListEmptyComponent={<EmptyView title="Bu filtrede poliçe yok" body="Yeni bir sigorta için Teklif Al sekmesini kullanabilirsiniz." />}
        />
      )}
    </View>
  );
}
