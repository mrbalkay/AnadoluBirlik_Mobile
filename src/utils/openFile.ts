/**
 * İndirilen belgeyi telefonun görüntüleyicisinde açar.
 *
 * Android, MIME türünü dosya adından (MimeTypeMap.getFileExtensionFromUrl)
 * çıkarır; adda "ç, ş, ğ" gibi harfler varsa uzantıyı bulamaz, tür boş
 * kalır ve önizleme "desteklenmiyor" sayılırdı. Bu yüzden tür her zaman
 * açıkça verilir ve önbellekteki dosya adı ASCII'ye katlanır.
 *
 * Görüntüleyici yoksa paylaşım menüsüne düşülmez: React Native Share
 * Android'de yalnız metin paylaşır, WhatsApp "Boş mesaj gönderilemez" derdi.
 */
import { File } from 'expo-file-system';
import { Alert, Linking, Platform } from 'react-native';

const TR: Record<string, string> = { ç: 'c', Ç: 'C', ğ: 'g', Ğ: 'G', ı: 'i', İ: 'I', ö: 'o', Ö: 'O', ş: 's', Ş: 'S', ü: 'u', Ü: 'U' };

/** Önbellek için güvenli, yalnız ASCII dosya adı */
export function safeFileName(name: string, fallback = 'belge'): string {
  const folded = name
    .replace(/[çÇğĞıİöÖşŞüÜ]/g, (c) => TR[c] ?? c)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '');
  return folded.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/_+/g, '_').slice(0, 80) || fallback;
}

/** Dosya adından MIME türü — sunucunun bildirdiği tür yoksa */
export function mimeFor(name: string, given?: string | null): string {
  if (given && given.includes('/') && given !== 'application/octet-stream') return given;
  const ext = name.toLowerCase().split('.').pop() ?? '';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'heic') return 'image/heic';
  return 'application/pdf';
}

const EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'text/plain': 'txt',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
};

/**
 * Önbellek dosya adı uzantıyla bitsin. iOS Quick Look türü yalnız
 * uzantıdan anlar: "Ruhsat" gibi uzantısız bir ad "önizlenemiyor"
 * sayılır. Ad zaten bilinen bir uzantıyla bitiyorsa dokunulmaz.
 */
export function withExtension(name: string, mime: string): string {
  const ext = EXT[mime.toLowerCase()] ?? 'pdf';
  const cur = name.toLowerCase().split('.').pop() ?? '';
  if (name.includes('.') && Object.values(EXT).includes(cur)) return name;
  if (cur === 'jpeg') return name;
  return `${name}.${ext}`;
}

export async function openLocalFile(file: File, title: string, mime: string): Promise<void> {
  if (await File.canPreview(file, { mimeType: mime })) {
    await File.preview(file, { title, mimeType: mime });
    return;
  }
  if (Platform.OS === 'android') {
    const pdf = mime === 'application/pdf';
    Alert.alert(
      'Belge görüntüleyici bulunamadı',
      pdf
        ? 'Telefonunuzda PDF açabilen bir uygulama yok. Google Drive ya da bir PDF görüntüleyici kurduktan sonra tekrar deneyin.'
        : 'Bu belgeyi açabilen bir uygulama bulunamadı.',
      pdf
        ? [
            { text: 'Vazgeç', style: 'cancel' },
            { text: 'Google Drive', onPress: () => void Linking.openURL('market://details?id=com.google.android.apps.docs').catch(() => undefined) },
          ]
        : [{ text: 'Tamam' }],
    );
    return;
  }
  Alert.alert('Belge açılamadı', 'Bu belge türü önizlenemiyor.');
}
