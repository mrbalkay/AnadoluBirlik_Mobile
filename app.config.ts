/**
 * app.json'u temel alır; ortama ve depodaki dosyalara bağlı ayarları ekler.
 *
 * OTA (uygulama içi güncelleme) — docs/OTA_GUNCELLEME.md:
 *   - Güncellemeler CRM'den gelir (Expo hesabı yok).
 *   - Çalışma sürümü = app.json "version": aynı mağaza sürümündeki telefonlar
 *     aynı OTA paketlerini alır.
 *   - İmza sertifikası (certs/ota-certificate.pem, herkese açık) depoda varsa
 *     uygulamaya gömülür ve telefon yalnız imzası tutan paketi kabul eder.
 *     Sertifika eklenmeden alınan mağaza derlemesi OTA almaz (güvenli varsayılan).
 */
import fs from 'node:fs';
import path from 'node:path';

import type { ConfigContext, ExpoConfig } from 'expo/config';

const OTA_SERVER_URL = (process.env.OTA_SERVER_URL || 'https://crm.anadolubirliksigorta.com.tr').replace(/\/+$/, '');
const CERT = 'certs/ota-certificate.pem';

export default ({ config }: ConfigContext): ExpoConfig => {
  const hasCert = fs.existsSync(path.join(__dirname, CERT));

  return {
    ...(config as ExpoConfig),
    runtimeVersion: { policy: 'appVersion' },
    updates: {
      enabled: hasCert,
      url: `${OTA_SERVER_URL}/api/app-updates/manifest`,
      // Denetimi uygulama kendisi yapar (src/updates/UpdateBar.tsx): açılışta
      // denetler, indirir ve "Yeniden Başlat" barı gösterir.
      checkAutomatically: 'NEVER',
      fallbackToCacheTimeout: 0,
      ...(hasCert
        ? {
            codeSigningCertificate: `./${CERT}`,
            codeSigningMetadata: { keyid: 'main', alg: 'rsa-v1_5-sha256' },
          }
        : {}),
    },
    extra: {
      ...(config.extra ?? {}),
      otaEnabled: hasCert,
    },
  };
};
