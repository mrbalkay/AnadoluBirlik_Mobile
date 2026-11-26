/** Tek dokunuşla temsilciye ulaşma: arama, WhatsApp, e-posta. */
import { Alert, Linking } from 'react-native';

import type { Representative } from '../api/types';
import { waNumber } from './format';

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

export async function whatsappRep(rep: Representative | undefined, text = 'Merhaba, ') {
  const num = rep?.whatsapp ?? rep?.phone;
  if (!num) {
    Alert.alert('WhatsApp numarası yok', 'Temsilcinize uygulama içinden mesaj gönderebilirsiniz.');
    return;
  }
  const app = `whatsapp://send?phone=${waNumber(num)}&text=${encodeURIComponent(text)}`;
  const web = `https://wa.me/${waNumber(num)}?text=${encodeURIComponent(text)}`;
  try {
    if (await Linking.canOpenURL(app)) await Linking.openURL(app);
    else await Linking.openURL(web);
  } catch {
    Alert.alert('WhatsApp açılamadı', num);
  }
}
