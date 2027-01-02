/**
 * Play Console → Veri güvenliği formunu depodaki CSV'den günceller (Developer API: dataSafety).
 *
 * Ortam: PLAY_SERVICE_ACCOUNT_JSON, PLAY_PACKAGE. Kullanım: node scripts/play-data-safety.mjs store/play/veri-guvenligi.csv
 * Hizmet hesabının yetkisi yoksa derlemeyi durdurmaz, uyarı yazar: aynı CSV Play Console'da
 * Uygulama içeriği → Veri güvenliği → "CSV'den içe aktar" ile elle de yüklenebilir.
 */
import fs from 'node:fs';

import { call, parseServiceAccount, token } from './play-upload.mjs';

const csv = fs.readFileSync(process.argv[2] ?? 'store/play/veri-guvenligi.csv', 'utf8');
const pkg = process.env.PLAY_PACKAGE || 'com.anadolubirliksigorta.app';
try {
  const tok = await token(parseServiceAccount(process.env.PLAY_SERVICE_ACCOUNT_JSON));
  await call(tok, 'POST', `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/dataSafety`, { safetyLabels: csv });
  console.log('Veri güvenliği formu güncellendi.');
} catch (e) {
  console.log(`::warning::Veri güvenliği formu güncellenemedi; CSV'yi Play Console'dan elle içe aktarın. (${e.message})`);
}
