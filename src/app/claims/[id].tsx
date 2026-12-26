/** Hasar dosyası detayı — durum adımları, zaman çizelgesi, belgeler, temsilciye ulaşma. */
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';

import { ApiError, downloadCustomerDocument, uploadDocument } from '../../api/client';
import { useAttachClaimDocs, useClaim, useHome } from '../../api/hooks';
import type { CustomerDocument, LocalFile } from '../../api/types';
import { ClaimStatusBadge, ClaimSteps } from '../../components/ClaimStatus';
import { DocumentSheet } from '../../components/DocumentSheet';
import { Icon } from '../../components/Icon';
import { ProfileScreen, Section } from '../../components/profile';
import { Button, ErrorView, Loading, Row, T } from '../../components/ui';
import { colors } from '../../theme';
import { callRep, whatsappRep } from '../../utils/contact';
import { formatDate, formatTL } from '../../utils/format';
import { mimeFor, openLocalFile } from '../../utils/openFile';

const REPORT: Record<string, string> = { agreed: 'Anlaşmalı tutanak', police: 'Polis / jandarma tutanağı', none: 'Tutanak yok' };

export default function HasarDetayScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cid = Number(id);
  const { data: c, isLoading, error, refetch, isRefetching } = useClaim(cid);
  const home = useHome();
  const attach = useAttachClaimDocs(cid);
  const [sheet, setSheet] = useState(false);
  const [uploading, setUploading] = useState(false);

  if (isLoading) return <Loading />;
  if (error || !c) return <ErrorView message={(error as Error)?.message ?? 'Hasar dosyası bulunamadı.'} onRetry={refetch} />;

  const rep = home.data?.representative;

  const addPhoto = async (file: LocalFile) => {
    setUploading(true);
    try {
      const d = (await uploadDocument(file, 'hasar', `${c.claim_number} fotoğrafı`)) as CustomerDocument;
      await attach.mutateAsync([d.id]);
    } catch (e) {
      Alert.alert('Fotoğraf eklenemedi', e instanceof ApiError || e instanceof Error ? e.message : 'Lütfen tekrar deneyin.');
    } finally {
      setUploading(false);
    }
  };

  const open = async (d: { id: number; title: string; mime: string }) => {
    try {
      const mime = mimeFor(d.title, d.mime);
      const f = await downloadCustomerDocument(d.id, d.title, mime);
      await openLocalFile(f, d.title, mime);
    } catch (e) {
      Alert.alert('Belge açılamadı', e instanceof ApiError ? e.message : 'Lütfen tekrar deneyin.');
    }
  };

  return (
    <ProfileScreen title={`${c.type_label} · ${c.policy_type}`} sub={`${c.claim_number} · ${c.subject}`} refreshing={isRefetching} onRefresh={() => void refetch()}>
      <View style={styles.card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T weight="extrabold" size={12} color={colors.goldText} style={{ letterSpacing: 1.2 }}>
            DURUM
          </T>
          <ClaimStatusBadge status={String(c.status)} label={c.status_label} />
        </View>
        <ClaimSteps status={String(c.status)} />
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button label="Temsilciyi ara" icon="phone" onPress={() => void callRep(rep)} style={{ flex: 1 }} height={48} />
        <Button label="WhatsApp" icon="whatsapp" variant="whatsapp" onPress={() => void whatsappRep(rep, `Merhaba, ${c.claim_number} numaralı hasar dosyam hakkında yazıyorum.`)} style={{ flex: 1 }} height={48} />
      </View>

      <Section title="Olay">
        <Row label="Olay tarihi" value={c.incident_date ? formatDate(c.incident_date) : '—'} />
        {c.location ? <Row label="Yer" value={c.location} /> : null}
        {c.other_party ? <Row label="Karşı taraf" value={c.other_plate ?? 'Var'} /> : null}
        {c.report_type ? <Row label="Tutanak" value={REPORT[c.report_type] ?? c.report_type} /> : null}
        {c.injured ? <Row label="Yaralı" value="Var" /> : null}
        {c.approved_amount != null ? <Row label="Onaylanan tutar" value={formatTL(c.approved_amount)} /> : null}
        {c.paid_amount != null ? <Row label="Ödenen tutar" value={formatTL(c.paid_amount)} /> : null}
        <View style={{ paddingVertical: 12 }}>
          <T size={14} style={{ lineHeight: 20 }}>
            {c.description}
          </T>
        </View>
        {c.lat != null && c.lng != null ? (
          <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(`https://maps.google.com/?q=${c.lat},${c.lng}`)} style={{ paddingBottom: 12, flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Icon name="mapPin" size={16} color={colors.goldText} />
            <T weight="bold" size={13} color={colors.goldText}>
              Haritada göster
            </T>
          </Pressable>
        ) : null}
      </Section>

      <Section title={`Fotoğraflar ve belgeler (${c.documents.length})`}>
        {c.documents.map((d, i) => (
          <Pressable key={d.id} accessibilityRole="button" onPress={() => void open(d)} style={[styles.doc, i < c.documents.length - 1 && styles.divider]}>
            <Icon name={d.mime === 'application/pdf' ? 'doc' : 'image'} size={18} color={colors.goldText} />
            <T weight="bold" size={14} style={{ flex: 1 }} numberOfLines={1}>
              {d.title}
            </T>
            <Icon name="chevronRight" size={16} color={colors.muted} />
          </Pressable>
        ))}
        <View style={{ paddingVertical: 12 }}>
          <Button label="Fotoğraf ekle" icon="camera" variant="sand" height={46} loading={uploading} disabled={c.documents.length >= 10} onPress={() => setSheet(true)} />
        </View>
      </Section>

      <Section title="Dosya geçmişi">
        {[...c.timeline].reverse().map((t, i) => (
          <View key={`${t.at}-${i}`} style={[styles.event, i < c.timeline.length - 1 && styles.divider]}>
            <View style={styles.dot} />
            <View style={{ flex: 1, gap: 2 }}>
              <T weight="extrabold" size={13}>
                {t.status_label ?? 'Not'}
              </T>
              {t.note ? (
                <T size={13} color={colors.muted} style={{ lineHeight: 18 }}>
                  {t.note}
                </T>
              ) : null}
              <T size={11} color={colors.muted}>
                {formatDate(t.at.slice(0, 10))} {t.at.slice(11, 16)}
              </T>
            </View>
          </View>
        ))}
      </Section>

      <DocumentSheet visible={sheet} fixedType="hasar" title="Hasar fotoğrafı ekle" onClose={() => setSheet(false)} onPicked={(f) => void addPhoto(f)} />
    </ProfileScreen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 20, padding: 16, gap: 16 },
  doc: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, minHeight: 48 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  event: { flexDirection: 'row', gap: 12, paddingVertical: 12 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.gold, marginTop: 5 },
});
