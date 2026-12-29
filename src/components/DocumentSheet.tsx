/**
 * Belge ekleme alt penceresi: tür seçimi + Fotoğraf çek / Galeriden seç / Dosya.
 * Sistem uyarı penceresi Android'de en çok 3 düğme gösterdiği için kendi
 * penceremiz; iki platformda aynı görünür.
 */
import { useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { DocType, LocalFile } from '../api/types';
import { colors } from '../theme';
import { fromCamera, fromFiles, fromLibrary } from '../utils/pickFile';
import { Icon, type IconName } from './Icon';
import { T } from './ui';

export const DOC_TYPES: { id: DocType; label: string }[] = [
  { id: 'ruhsat', label: 'Ruhsat' },
  { id: 'kimlik', label: 'Kimlik' },
  { id: 'ehliyet', label: 'Ehliyet' },
  { id: 'tapu', label: 'Tapu' },
  { id: 'police', label: 'Poliçe' },
  { id: 'hasar', label: 'Hasar fotoğrafı' },
  { id: 'diger', label: 'Diğer' },
];

export const docLabel = (t: string) => DOC_TYPES.find((d) => d.id === t)?.label ?? 'Belge';

type Props = {
  visible: boolean;
  initialType?: DocType;
  onClose: () => void;
  onPicked: (file: LocalFile, docType: DocType) => void;
  /** Tür seçimi gizlenir, bu tür kullanılır (ör. hasar fotoğrafları) */
  fixedType?: DocType;
  title?: string;
  /** Yalnız fotoğraf (PDF seçeneği gizli) */
  photosOnly?: boolean;
  note?: string;
};

function Option({ icon, label, onPress, disabled }: { icon: IconName; label: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.option, pressed && { opacity: 0.8 }]}>
      <View style={styles.optIcon}>
        <Icon name={icon} size={22} color={colors.text} />
      </View>
      <T weight="bold" size={15}>
        {label}
      </T>
    </Pressable>
  );
}

export function DocumentSheet({ visible, initialType = 'ruhsat', onClose, onPicked, fixedType, title = 'Belge ekle', photosOnly, note = 'Belgeniz yalnız temsilcinizle paylaşılır. En çok 15 MB.' }: Props) {
  const insets = useSafeAreaInsets();
  const [picked, setType] = useState<DocType>(initialType);
  const type = fixedType ?? picked;
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<LocalFile | null>) => {
    setBusy(true);
    try {
      const f = await fn();
      if (f) {
        onPicked(f, type);
        onClose();
      }
    } catch {
      Alert.alert('Belge eklenemedi', 'Lütfen tekrar deneyin.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Kapat" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.grip} />
        <T weight="extrabold" size={18} accessibilityRole="header">
          {title}
        </T>
        {fixedType ? null : (
        <>
        <T weight="semibold" size={12} color={colors.muted}>
          Belge türü
        </T>
        <View style={styles.types} accessibilityRole="radiogroup">
          {DOC_TYPES.filter((d) => d.id !== 'hasar').map((d) => {
            const on = d.id === type;
            return (
              <Pressable
                key={d.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => setType(d.id)}
                style={[styles.type, on && styles.typeOn]}
              >
                <T weight="bold" size={13} color={on ? '#FFFFFF' : colors.text}>
                  {d.label}
                </T>
              </Pressable>
            );
          })}
        </View>
        </>
        )}
        {busy ? (
          <ActivityIndicator color={colors.text} style={{ marginVertical: 24 }} />
        ) : (
          <View style={{ gap: 8 }}>
            <Option disabled={busy} icon="camera" label="Fotoğraf çek" onPress={() => void run(() => fromCamera(type))} />
            <Option disabled={busy} icon="image" label="Galeriden seç" onPress={() => void run(() => fromLibrary(type))} />
            {photosOnly ? null : <Option disabled={busy} icon="doc" label="Dosya seç (PDF)" onPress={() => void run(fromFiles)} />}
          </View>
        )}
        <T size={11} color={colors.muted} style={{ textAlign: 'center' }}>
          {note}
        </T>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(11,31,58,0.45)' },
  sheet: { backgroundColor: colors.ivory, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 },
  grip: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: 4 },
  types: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  type: { height: 38, paddingHorizontal: 14, borderRadius: 19, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, justifyContent: 'center' },
  typeOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  option: { height: 56, borderRadius: 16, backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14 },
  optIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
});
