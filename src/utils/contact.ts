/** Tek dokunuşla temsilciye ulaşma: arama, WhatsApp, e-posta. */
import { Alert, Linking } from 'react-native';

import type { Representative } from '../api/types';
import { waNumber } from './format';

/** Numarayı telefonun çeviricisinde açar ("444 1 999" ve "+90…" ikisi de olur) */
export const dial = (n: string) => Linking.openURL(`tel:${n.replace(/[^\d+]/g, '')}`).catch(() => Alert.alert('Arama başlatılamadı', n));

export async function callRep(rep: Representative | undefined) {
  if (!rep?.phone) {
    Alert.alert('Telefon numarası yok', 'Temsilcinizin telefon numarası tanımlı değil. Mesaj gönderebilirsiniz.');
    return;
  }
  try {
    await Linking.openURL(`tel:${rep.phone.replace(/\s/g, '')}`);
  } catch {
    Alert.alert('Arama başlatılamadı', rep.phone);
  }
}

const DEFAULT_WA_TEXT = 'Merhaba, AnadoluBirlik Sigorta uygulamasından yazıyorum.';

export async function whatsappRep(rep: Representative | undefined, text = DEFAULT_WA_TEXT) {
  const num = rep?.whatsapp ?? rep?.phone;
  if (!num) {
    Alert.alert('WhatsApp numarası yok', 'Temsilcinize uygulama içinden mesaj gönderebilirsiniz.');
    return;
  }
  const msg = encodeURIComponent(text.trim() || DEFAULT_WA_TEXT);
  const app = `whatsapp://send?phone=${waNumber(num)}&text=${msg}`;
  const web = `https://wa.me/${waNumber(num)}?text=${msg}`;
  // Android 11+ paket görünürlüğü nedeniyle canOpenURL WhatsApp kurulu olsa da
  // false dönebiliyor; önce doğrudan uygulamayı dene, olmazsa wa.me bağlantısı.
  try {
    await Linking.openURL(app);
  } catch {
    try {
      await Linking.openURL(web);
    } catch {
      Alert.alert('WhatsApp açılamadı', num);
    }
  }
}
