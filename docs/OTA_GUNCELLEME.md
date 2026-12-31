# Uygulama İçi Güncelleme (OTA) — EAS Update

Hazırlayan: Mehmet BALKAY · güncelleme 2026-12-29

Güncellemeler Expo'nun EAS Update hizmetinden gelir.
Proje: https://expo.dev/accounts/mbalkay/projects/anadolubirlik-sigorta

## Güncelleme yayınlama

```bash
npx eas-cli@latest update --channel production --environment production --message "Ne değişti"
```

Önce denemek için `--channel preview --environment preview` (preview profiliyle derlenmiş uygulamaya gider).
Uygulama açılışta denetler, indirir ve "Uygulama güncellemesi var · Yeniden Başlat" barını gösterir.

- **Kanal:** `eas.json` profili belirler (`production` → production, `preview` → preview).
- **Çalışma sürümü:** `app.json → version`. Yerel kütüphane, izin, simge ya da SDK değişince `version` artırılır ve
  yeni mağaza derlemesi alınır; aksi hâlde OTA yeterlidir.
- **Geri alma:** `npx eas-cli@latest update:rollback`

## Hangi telefonlar alır?

Yalnız EAS Update adresi gömülü derlemeler: **Android 106 ve sonrası, iOS 11 ve sonrası**. Daha eski kurulumlar
(mağazaya gönderilen Android 105 dahil, iOS 10 ve öncesi, APK test derlemeleri) CRM sunucusuna bakar.

**Geçiş süresince iki yere de yayınlayın.** Actions → "OTA — Güncelleme yayınla" → Hedef: `ikisi` tek çalıştırmada
hem CRM'e (eski kurulumlar) hem Expo'ya (yeni kurulumlar) gönderir. Expo hedefi `EXPO_TOKEN` sırrını ister:
expo.dev → Account settings → Access tokens → Create token; GitHub → Settings → Secrets and variables → Actions →
New repository secret. Sır yoksa yukarıdaki `eas update` komutu bilgisayardan çalıştırılır. (103 de EAS'a bakar ama reddedildi, hiç yayınlanmadı.)

---

# Eski düzen: CRM üzerinde OTA (yalnız önceki kurulumlar için)

Expo Updates protokolü (v1) ile, Expo hesabı olmadan, güncellemeler CRM
sunucusunda barındırılır.

```
GitHub Actions "OTA — Güncelleme yayınla"
  npm ci → denetimler → expo export (ios + android)
  → manifest üret (her platform) → özel anahtarla imzala (RSA-SHA256)
  → paket + manifestler CRM'e yükle  (POST /api/app-updates/upload, Bearer token)
CRM
  GET /api/app-updates/manifest   ← telefonlar (expo-platform, expo-runtime-version)
  GET /api/app-updates/assets/{updateId}/{yol}
  Firma Yönetimi → Mobil Güncellemeler (Patron): liste, yayından kaldır, yükleme anahtarı
Uygulama
  açılışta denetler → indirir → alt bar "Uygulama güncellemesi var · Yeniden Başlat"
```

## Sözleşme

- **Manifest ucu** `GET /api/app-updates/manifest`
  - İstek başlıkları: `expo-protocol-version: 1`, `expo-platform: ios|android`,
    `expo-runtime-version`, `expo-expect-signature` (imza bekleniyor).
  - Yanıt: `multipart/mixed` tek parça `manifest`; parça başlığı
    `content-type: application/json`, `expo-signature: sig="…", keyid="main"`.
    Yanıt başlıkları: `expo-protocol-version: 1`, `expo-sfv-version: 0`,
    `cache-control: private, max-age=0`.
  - O platform ve çalışma sürümü için yayında güncelleme yoksa `204` (gövdesiz).
  - Manifest gövdesi ve imzası CI'da üretilir; CRM **olduğu gibi** sunar
    (bayt bayt; yeniden JSON'a çevirmez — imza bozulur).
- **Varlık ucu** `GET /api/app-updates/assets/{updateId}/{yol}`: paketteki
  dosyayı doğru `content-type` ile akıtır; `{yol}` paket içinden çıkamaz.
- **Yükleme ucu** `POST /api/app-updates/upload` (`Authorization: Bearer <token>`):
  `multipart/form-data` → `bundle` (zip: `expo export` çıktısı +
  `manifest-ios.json`, `manifest-ios.sig`, `manifest-android.json`,
  `manifest-android.sig`, `update.json` = `{id, runtimeVersion, createdAt,
  message, commit}`). Yeni güncelleme yüklendiği anda yayına girer.
- **Geri alma:** Telefonlar daha eski bir paketi kabul etmez. "Yayından kaldır"
  o güncellemeyi sunmayı bırakır (henüz almamış telefonlar almaz). Almış
  telefonları düzeltmek için iş akışı önceki bir commit'le yeniden çalıştırılır
  (yeni `createdAt` ile yayınlanır).

## Bir kez yapılacaklar

1. **İmza anahtarı (senin bilgisayarında):** mobil uygulama klasöründe

   ```bash
   npx expo-updates codesigning:generate --key-output-directory ota-keys --certificate-output-directory certs --certificate-validity-duration-years 10 --certificate-common-name "AnadoluBirlik Sigorta"
   ```

   - `certs/certificate.pem` → **herkese açık** sertifika: depoya `certs/ota-certificate.pem` adıyla eklenir (uygulamanın içine gömülür).
   - `ota-keys/private-key.pem` → **gizli**: GitHub sırrı `OTA_PRIVATE_KEY` olarak eklenir; depoya ASLA eklenmez, sohbete yapıştırılmaz.
2. **Yükleme anahtarı:** CRM → Firma Yönetimi → Mobil Güncellemeler →
   "Yükleme anahtarı üret" → GitHub sırrı `OTA_UPLOAD_TOKEN`.
3. GitHub değişkeni `OTA_SERVER_URL` = `https://crm.anadolubirliksigorta.com.tr`
   (Settings → Variables).
4. Sertifika depoya eklendikten sonra **yeni bir mağaza derlemesi** (iOS +
   Android) alınır; OTA o sürümden itibaren çalışır.

## Çalışma sürümü (runtimeVersion)

`appVersion` politikası: `app.json → version` aynı kaldıkça OTA güncellemeleri
o mağaza sürümüne gider. Yerel kütüphane/izin/SDK değişikliğinde `version`
artırılır ve yeni mağaza derlemesi alınır; eski sürümdeki telefonlara yeni
çalışma sürümünün OTA paketleri gitmez.
