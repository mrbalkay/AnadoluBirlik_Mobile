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
// Android bildirimleri (Firebase Cloud Messaging): Firebase'in herkese açık
// istemci yapılandırması. Dosya yoksa derleme yine çalışır, yalnız Android
// cihaz bildirim jetonu alamaz. Ayrıntı: docs/PLAY_STORE.md
const GOOGLE_SERVICES = 'google-services.json';

export default ({ config }: ConfigContext): ExpoConfig => {
  const hasCert = fs.existsSync(path.join(__dirname, CERT));
  const hasFirebase = fs.existsSync(path.join(__dirname, GOOGLE_SERVICES));

  return {
    ...(config as ExpoConfig),
    runtimeVersion: { policy: 'appVersion' },
    android: {
      ...(config.android ?? {}),
      ...(hasFirebase ? { googleServicesFile: `./${GOOGLE_SERVICES}` } : {}),
    },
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
      androidPushEnabled: hasFirebase,
    },
  };
};
