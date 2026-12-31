/** Bana paylaşılan poliçe — fiyatsız özet, teminatlar, şirket hattı; izin verildiyse PDF. */
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';

import { downloadDocument } from '../../api/client';
import { useSharedPolicy } from '../../api/hooks';
import { Coverages } from '../../components/Coverages';
import { ProfileScreen, Section } from '../../components/profile';
import { Button, ErrorView, Loading, Row, T } from '../../components/ui';
import { colors } from '../../theme';
import { formatDate } from '../../utils/format';
import { openLocalFile } from '../../utils/openFile';

export default function PaylasilanPoliceScreen() {
  const { share, policy } = useLocalSearchParams<{ share: string; policy: string }>();
  const shareId = Number(share);
  const { data: p, isLoading, error, refetch } = useSharedPolicy(shareId, Number(policy));
  const [busy, setBusy] = useState(false);

  if (isLoading) return <Loading />;
  if (error || !p) {
    return (
      <ProfileScreen title="Paylaşılan poliçe">
        <ErrorView message={(error as Error)?.message ?? 'Poliçe alınamadı.'} onRetry={refetch} />
      </ProfileScreen>
    );
  }
  const doc = p.documents[0];
  const open = async () => {
    setBusy(true);
    try {
      await openLocalFile(await downloadDocument(p.id, doc.id, doc.name, shareId), doc.name, 'application/pdf');
    } catch (e) {
      Alert.alert('Belge açılamadı', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ProfileScreen title={p.type} sub={`${p.owner_name} sizinle paylaştı`}>
      <Section title="Poliçe">
        <Row label="Şirket" value={p.company} />
        <Row label="Konu" value={p.subject || '—'} />
        <Row label="Poliçe no" value={p.policy_number} />
        <Row label="Başlangıç" value={formatDate(p.start_date)} />
        <Row label="Bitiş" value={formatDate(p.end_date)} last />
      </Section>
      {p.coverages.length ? (
        <View style={{ gap: 10 }}>
          <T weight="extrabold" size={15} accessibilityRole="header" style={{ paddingHorizontal: 4 }}>
            Teminatlar
          </T>
          <Coverages coverages={p.coverages} guide={p.coverage_guide} />
        </View>
      ) : null}
      {p.call_center ? <Button label="Sigorta şirketini ara" icon="phone" iconColor={colors.gold} onPress={() => void Linking.openURL(`tel:${p.call_center!.replace(/[^\d+]/g, '')}`).catch(() => Alert.alert('Arama başlatılamadı', p.call_center!))} /> : null}
      {doc ? <Button label="Poliçe PDF" icon="download" variant="sand" loading={busy} onPress={() => void open()} /> : null}
    </ProfileScreen>
  );
}
