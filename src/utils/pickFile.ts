/**
 * Belge seçimi: kamera, galeri ya da dosya (PDF). Fotoğraflar yüklemeden
 * önce en uzun kenarı 2000 px olacak şekilde küçültülür ve JPEG'e çevrilir
 * (iPhone HEIC dahil) — hem hızlı yüklenir hem CRM'de her yerde açılır.
 */
import * as DocumentPicker from 'expo-document-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Linking } from 'react-native';

import type { LocalFile } from '../api/types';

const MAX_EDGE = 2000;
const MAX_BYTES = 15 * 1024 * 1024;

async function shrink(asset: ImagePicker.ImagePickerAsset, base: string): Promise<LocalFile> {
  const w = asset.width ?? 0;
  const h = asset.height ?? 0;
  let ctx = ImageManipulator.manipulate(asset.uri);
  if (Math.max(w, h) > MAX_EDGE) {
    ctx = ctx.resize(w >= h ? { width: MAX_EDGE, height: null } : { width: null, height: MAX_EDGE });
  }
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ compress: 0.82, format: SaveFormat.JPEG });
  return { uri: out.uri, name: `${base}-${Date.now()}.jpg`, mime: 'image/jpeg' };
}

function denied(what: string) {
  Alert.alert(`${what} izni gerekli`, `Belge eklemek için ${what.toLocaleLowerCase('tr-TR')} izni verin.`, [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Ayarları aç', onPress: () => void Linking.openSettings() },
  ]);
}

export async function fromCamera(base: string): Promise<LocalFile | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) {
    denied('Kamera');
    return null;
  }
  const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1, exif: false });
  if (r.canceled || !r.assets?.[0]) return null;
  return shrink(r.assets[0], base);
}

export async function fromLibrary(base: string): Promise<LocalFile | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, exif: false });
  if (r.canceled || !r.assets?.[0]) return null;
  return shrink(r.assets[0], base);
}

export async function fromFiles(): Promise<LocalFile | null> {
  const r = await DocumentPicker.getDocumentAsync({
    type: ['application/pdf', 'image/jpeg', 'image/png', 'image/heic', 'image/heif'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  if (a.size && a.size > MAX_BYTES) {
    Alert.alert('Dosya çok büyük', 'En çok 15 MB büyüklüğünde dosya yükleyebilirsiniz.');
    return null;
  }
  return { uri: a.uri, name: a.name || 'belge.pdf', mime: a.mimeType || 'application/pdf', size: a.size ?? null };
}
