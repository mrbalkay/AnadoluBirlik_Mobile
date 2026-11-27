import { File } from 'expo-file-system';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, downloadCustomerDocument } from '../api/client';
import { useDocuments, useUploadDocument } from '../api/hooks';
import type { CustomerDocument } from '../api/types';
import { DocumentSheet, docLabel } from '../components/DocumentSheet';
import { Icon } from '../components/Icon';
import { Badge, Button, EmptyView, ErrorView, Loading, T, Watermark } from '../components/ui';
import { colors } from '../theme';
import { relativeTime } from '../utils/format';
import { useStatusBar } from '../utils/useStatusBar';

export default function DocumentsScreen() {
  useStatusBar('dark');
  const insets = useSafeAreaInsets();
  const { data, isLoading, error, refetch, isRefetching } = useDocuments();
  const upload = useUploadDocument();
  const [sheet, setSheet] = useState(false);
  const [opening, setOpening] = useState<number | null>(null);

  const open = async (d: CustomerDocument) => {
    setOpening(d.id);
    try {
      const f = await downloadCustomerDocument(d.id, d.title);
      if (await File.canPreview(f)) await File.preview(f, { title: d.title });
      else await Share.share({ url: f.uri, title: d.title });
    } catch (e) {
      Alert.alert('Belge açılamadı', e instanceof ApiError ? e.message : 'Lütfen tekrar deneyin.');
    } finally {
      setOpening(null);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.ivory }}>
      <Watermark />
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, gap: 14, paddingBottom: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
          <Icon name="chevronLeft" size={20} />
        </Pressable>
        <View style={{ marginHorizontal: 4, gap: 4 }}>
          <T weight="extrabold" size={28} accessibilityRole="header" style={{ letterSpacing: -0.5 }}>
            Belgelerim
          </T>
          <T size={13} color={colors.muted}>
            Ruhsat, kimlik gibi belgelerinizi temsilcinizle paylaşın.
          </T>
        </View>
        <Button label="Belge ekle" icon="upload" iconColor={colors.gold} onPress={() => setSheet(true)} loading={upload.isPending} />
      </View>

      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorView message={(error as Error).message} onRetry={refetch} />
      ) : (
        <FlatList
          data={data ?? []}
          keyExtractor={(d) => String(d.id)}
          contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: insets.bottom + 24, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
          ListEmptyComponent={<EmptyView title="Henüz belge yok" body="Teklif ya da işlemleriniz için belgelerinizi buradan ekleyebilirsiniz." />}
          renderItem={({ item: d }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${d.title}, ${docLabel(d.doc_type)}`}
              onPress={() => void open(d)}
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
            >
              <View style={styles.icon}>
                <Icon name={d.mime === 'application/pdf' ? 'doc' : 'image'} size={20} color={colors.goldText} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <T weight="extrabold" size={14} numberOfLines={1}>
                  {d.title}
                </T>
                <T weight="semibold" size={12} color={colors.muted}>
                  {docLabel(d.doc_type)} · {relativeTime(d.created_at)}
                </T>
              </View>
              {opening === d.id ? (
                <T size={12} color={colors.muted}>Açılıyor…</T>
              ) : (
                <Badge label={d.uploaded_by === 'customer' ? 'Siz' : 'Acente'} tone={d.uploaded_by === 'customer' ? 'info' : 'ok'} />
              )}
            </Pressable>
          )}
        />
      )}

      <DocumentSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        onPicked={(file, docType) =>
          upload.mutate(
            { file, docType, title: docLabel(docType) },
            {
              onSuccess: () => Alert.alert('Belge yüklendi', 'Temsilciniz belgenizi görebilir.'),
              onError: (e) => Alert.alert('Yüklenemedi', (e as Error).message),
            },
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  row: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#F4EDDF', alignItems: 'center', justifyContent: 'center' },
});
