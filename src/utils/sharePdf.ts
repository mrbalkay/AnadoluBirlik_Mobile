/**
 * PDF'i telefonun paylaşım menüsüne verir: WhatsApp, e-posta, yazdırma… Dosya önbellekte durur,
 * hiçbir sunucuya gitmez.
 *  - Paylaşım modülü olan sürüm: iki platformda da doğrudan menü
 *  - Eski iPhone sürümü: React Native Share dosyayı da paylaşır
 *  - Eski Android sürümü: Share yalnız metin gönderir; belge görüntüleyicide açılır, oradan paylaşılır
 */
import { requireOptionalNativeModule } from 'expo';
import { File, Paths } from 'expo-file-system';
import { Alert, Platform, Share } from 'react-native';

import { openLocalFile, safeFileName } from './openFile';

const PDF = 'application/pdf';
const hasSharing = () => Platform.OS !== 'web' && requireOptionalNativeModule('ExpoSharing') !== null;

function save(pdf: string, name: string): File {
  const f = new File(Paths.cache, `${safeFileName(name)}.pdf`);
  if (f.exists) f.delete();
  f.create();
  f.writeSync(pdf);
  return f;
}

/** Yalnız geliştirme önizlemesi: tarayıcıda indirir */
function download(pdf: string, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([pdf], { type: PDF }));
  a.download = `${safeFileName(name)}.pdf`;
  a.click();
}

export async function sharePdf(pdf: string, name: string, title: string): Promise<void> {
  if (Platform.OS === 'web') return download(pdf, name);
  try {
    const f = save(pdf, name);
    if (hasSharing()) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const S = require('expo-sharing') as typeof import('expo-sharing');
      await S.shareAsync(f.uri, { mimeType: PDF, UTI: 'com.adobe.pdf', dialogTitle: title });
    } else if (Platform.OS === 'ios') {
      await Share.share({ url: f.uri });
    } else {
      Alert.alert('Belge açılacak', 'Açılan belgede paylaş simgesine dokunup WhatsApp ya da e-postayı seçin.', [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Belgeyi aç', onPress: () => void openLocalFile(f, title, PDF).catch(() => Alert.alert('Belge açılamadı', 'Tekrar deneyin.')) },
      ]);
    }
  } catch {
    Alert.alert('Belge gönderilemedi', 'Telefonda yer açıp tekrar deneyin.');
  }
}

export async function openPdf(pdf: string, name: string, title: string): Promise<void> {
  if (Platform.OS === 'web') return download(pdf, name);
  try {
    await openLocalFile(save(pdf, name), title, PDF);
  } catch {
    Alert.alert('Belge açılamadı', 'Telefonda yer açıp tekrar deneyin.');
  }
}
