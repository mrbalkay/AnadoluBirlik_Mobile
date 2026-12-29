# Google Play'e gönderim

Hazırlayan: Mehmet BALKAY · 2026-12-01 (güncelleme 2026-12-21)

> **Android paket adı: `com.anadolubirliksigorta.app`** — uygulama Anadolu Birlik Play geliştirici hesabında
> yayınlanır. İlk denemedeki `com.anadolubirliksigorta.mobil` eski hesapta kaldı ve artık kullanılmaz
> (Google bir paket adını tek hesapta tutar). iOS paket kimliği değişmedi.

Derleme Expo'da (EAS Build) yapılır; çıktı imzalı bir **AAB** dosyasıdır:

```bash
npx eas-cli@latest build -p android --profile production
```

Sürüm kodunu EAS artırır (sıradaki 106). İmza, bilgisayardaki `credentials.json` dosyasının gösterdiği yükleme
anahtarıyla atılır; bu dosya gizlidir ve depoya girmez. Eski yol (GitHub Actions → "Android — Google Play") yedektir;
104 ve 105 onunla derlendi. İki yol aynı anda kullanılmaz: yedek yolun kodu (100 + çalıştırma numarası) EAS sayacıyla çakışır,
kod Play'deki son koddan büyük olmalıdır.

## 1. Bir kez yapılacaklar

### 1.1 Yükleme anahtarı sırları (GitHub)
Settings → Secrets and variables → Actions → New repository secret:

| Sır | Değer |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | `ANDROID_KEYSTORE_BASE64.txt` dosyasının içeriğinin tamamı |
| `ANDROID_KEYSTORE_PASSWORD` | `ANAHTAR_BILGILERI.txt` içindeki şifre |
| `ANDROID_KEY_ALIAS` | `anadolubirlik-upload` |
| `ANDROID_KEY_PASSWORD` | `ANAHTAR_BILGILERI.txt` içindeki şifre |

`upload-keystore.jks` ve `ANAHTAR_BILGILERI.txt` güvenli bir yerde saklanmalıdır. Google Play Uygulama İmzalama açık
olduğu için anahtar kaybolursa Play Console'dan yükleme anahtarı sıfırlama istenebilir, ama bu günler sürer.
Aynı sırlar "Android — APK" iş akışında da kullanılır (APK'lar da kalıcı anahtarla imzalanır).

### 1.2 Play Console'da uygulamayı oluştur
1. https://play.google.com/console → **Uygulama oluştur**
   - Uygulama adı: **AnadoluBirlik Sigorta** · Varsayılan dil: **Türkçe – tr-TR**
   - Uygulama · **Ücretsiz**
2. Kontrol paneli → **Uygulamanızı ayarlayın** maddeleri (aşağıdaki 3. bölümdeki metinlerle).
3. **Test → Dahili test → Yeni sürüm oluştur** → GitHub'daki çalıştırma sayfasından indirilen `.aab` dosyasını yükle.
   (Yeni bir uygulamanın ilk paketi Google kuralı gereği elle yüklenir.)
4. "Play Uygulama İmzalama" önerildiğinde **kabul et** (Google imzalar; bizim anahtar yalnız yükleme anahtarıdır).

> Kişisel (bireysel) geliştirici hesabı 2023 sonrası açıldıysa, üretime çıkmadan önce **Kapalı test**te en az
> 12 test kullanıcısıyla 14 gün test zorunludur. Kurumsal (şirket) hesaplarda bu şart yoktur.

### 1.3 Otomatik gönderim (ilk elle yüklemeden sonra)
Google Cloud projesi `anadolubirlik-sigorta` içinde hizmet hesabı hazır:
**play-publisher@anadolubirlik-sigorta.iam.gserviceaccount.com** (Google Play Android Developer API etkin).
1. Play Console → **Kullanıcılar ve izinler → Yeni kullanıcı davet et** → yukarıdaki e-posta →
   Uygulama: AnadoluBirlik Sigorta → **Yönetici (tüm izinler)** ya da en az **Sürüm yönetimi** izinleri.
2. GitHub sırrı `PLAY_SERVICE_ACCOUNT_JSON` = `play-publisher.json` dosyasının içeriği.

Bundan sonra her çalıştırma AAB'yi seçilen kanala (internal / alpha / beta / production) kendisi gönderir.

## 2. Her sürümde
Actions → **Android — Google Play** → Run workflow → kanal ve sürüm notu. (Yedek yol; asıl yol EAS Build.)
JavaScript değişiklikleri için mağaza sürümü gerekmez: **OTA** (docs/OTA_GUNCELLEME.md) yeterlidir. Yeni yerel modül,
izin ya da simge değişikliğinde yeni AAB gerekir.

## 3. Mağaza girişi metinleri

**Uygulama adı (30):** AnadoluBirlik Sigorta

**Kısa açıklama (80):** Poliçeleriniz, ödemeleriniz ve temsilciniz tek uygulamada.

**Tam açıklama:**
```
AnadoluBirlik Sigorta müşterilerine özel mobil uygulama.

Tüm poliçeleriniz tek ekranda
• Kasko, trafik, sağlık, konut, DASK ve diğer poliçelerinizi görün
• Poliçe PDF'inizi açın, paylaşın
• Başlangıç ve bitiş tarihlerini, teminatları inceleyin

Hiçbir yenilemeyi kaçırmayın
• Poliçeniz bitmeden 15 gün önce bildirim
• Taksit ve ödeme hatırlatmaları
• Tek dokunuşla yenileme talebi

Temsilciniz bir dokunuş uzağınızda
• Temsilcinizi arayın, WhatsApp'tan yazın ya da uygulama içinden mesaj gönderin
• Hasar anında hızlı destek

Ödemeleriniz
• Taksit takvimi, kalan borç ve ödenenler

Teklif ve belgeler
• Kasko, trafik, sağlık, konut ve DASK için teklif isteyin
• Ruhsat, kimlik gibi belgelerinizi fotoğrafla gönderin

Poliçe detayında
• Sigorta şirketinizin çağrı merkezine tek dokunuşla ulaşın
• Anlaşmalı hastaneleri ve servisleri görün

Bilgileriniz
• Aile bireylerinizi, araçlarınızı ve konutlarınızı güncel tutun
• İletişim izinlerinizi yönetin

Uygulamaya giriş, temsilcinizin size ilettiği müşteri portalı bilgileriyle yapılır.
Face ID / parmak izi ile güvenli giriş desteklenir.
```

**Kategori:** Finans · **Etiketler:** Sigorta
**E-posta:** mehmet@balkay.net · **Web sitesi:** https://anadolubirliksigorta.com.tr
**Gizlilik politikası:** https://portal.anadolubirliksigorta.com.tr/gizlilik (CRM portalı, `views/portal/privacy.php`; yeni izin, veri türü ya da dış hizmet eklenince metin ve Veri güvenliği formu birlikte güncellenir)

**Görseller** (`store/play/`): `icon-512.png`, `feature-graphic-1024x500.png`, `screenshots/*.png` (1082×1922, 8 adet).

## 4. Uygulama içeriği beyanları

| Bölüm | Yanıt |
|---|---|
| Uygulama erişimi | Bazı işlevler kısıtlı → giriş bilgisi: `demo@anadolubirliksigorta.com.tr`, şifre CRM'deki Demo KULLANICI müşterisinin portal şifresi (depo herkese açık olduğu için buraya yazılmaz). Uygulama bu şifreyi `src/auth/demoLogin.ts` içindeki özetten tanır ve örnek verileri açar; **CRM'de ya da Play Console'da şifre değişirse yeni özet oraya eklenir** |
| Reklamlar | Uygulamada reklam yok |
| İçerik derecelendirmesi | Anket: kategori "Yardımcı program, verimlilik, iletişim veya diğer"; şiddet/cinsellik/kumar yok → **Herkes / 3+** |
| Hedef kitle | 18 yaş ve üzeri |
| Haber uygulaması | Hayır |
| Devlet uygulaması | Hayır |
| Finansal özellikler | Sigorta (poliçe görüntüleme, teklif talebi); uygulama içinde ödeme alınmaz |
| Sağlık | Sağlık uygulaması değil (yalnız sağlık sigortası poliçesi gösterilir) |

### Veri güvenliği (Data safety)
- Veriler aktarım sırasında şifrelenir: **Evet** (HTTPS).
- Kullanıcı veri silinmesini isteyebilir: **Evet** — temsilci / e-posta (https://portal.anadolubirliksigorta.com.tr/gizlilik#hesap-silme).
- Hesap uygulamada oluşturulmaz (temsilci açar); hesap silme bağlantısı istenirse aynı adres verilir.
- Üçüncü taraflarla paylaşım: **Hayır** (veriler acentenin kendi CRM'inde tutulur; reklam/analitik SDK'sı yok).

| Veri türü | Toplanır | Amaç | Zorunlu |
|---|---|---|---|
| Ad | Evet | Uygulama işlevselliği, hesap yönetimi | Evet |
| E-posta adresi | Evet | Hesap yönetimi, iletişim | Evet |
| Telefon numarası | Evet | Hesap yönetimi, iletişim | Evet |
| Adres | Evet | Uygulama işlevselliği (teklif) | Hayır |
| Diğer kimlik bilgileri (T.C. kimlik no, doğum tarihi) | Evet | Uygulama işlevselliği (poliçe/teklif) | Hayır |
| Satın alma geçmişi (poliçe, taksit) | Evet | Uygulama işlevselliği | Evet |
| Fotoğraflar / Dosyalar ve belgeler | Evet (kullanıcı yüklediğinde) | Uygulama işlevselliği (teklif belgeleri) | Hayır |
| Mesajlar (uygulama içi mesajlar) | Evet | Müşteri desteği | Hayır |
| Yaklaşık ve kesin konum | Evet (hasar/acil durumda olay yeri; hava kartında yaklaşık) | Uygulama işlevselliği | Hayır |
| Cihaz veya diğer kimlikler (bildirim jetonu) | Evet | Bildirimler | Hayır |

## 5. İzinler
Uygulama yalnız şu izinleri ister: internet, kamera (belge fotoğrafı), biyometrik (Face ID / parmak izi), titreşim,
bildirim. Mikrofon, ekran üstü pencere ve medya okuma izinleri `app.json → android.blockedPermissions` ile kaldırıldı
(galeri, Android'in sistem fotoğraf seçicisiyle izin istemeden açılır).

**Konum:** yalnız uygulama açıkken. **Arka plan konumu istenmez** (Google'ın ayrı onay formunu gerektirir; eklenmemeli).

**Yakındaki cihazlar (`BLUETOOTH_CONNECT`):** araç uyarısı için, yalnız müşteri "Araç uyarısı" ekranında "Devam et"e
dokununca istenir. Tarama (`BLUETOOTH_SCAN`) yok. Seçilen araç telefondan çıkmadığı için Veri güvenliği formunda
yeni bir satır gerekmez.

## 6. Android bildirimleri (Firebase Cloud Messaging)
CRM bildirimleri iOS'ta Apple'a (APNs), Android'de Google'a (FCM HTTP v1) doğrudan gönderilir; Expo Push kullanılmaz.

- **Firebase projesi:** `anadolubirlik-sigorta`, Android uygulaması
  `com.anadolubirliksigorta.app` (iOS paket kimliği `com.anadolubirliksigorta.mobil` olarak kalır).
- **Uygulama:** depodaki `google-services.json` (Firebase'in herkese açık istemci yapılandırması; gizli değildir)
  derlemede `app.config.ts` ile eklenir. Dosya yoksa derleme çalışır ama Android bildirim jetonu alamaz.
- **CRM:** Firma Yönetimi → Müşteri Bildirimleri → **Android (Firebase)** bölümüne `firebase-crm-fcm.json`
  (hizmet hesabı crm-fcm@anadolubirlik-sigorta.iam.gserviceaccount.com, rol: Firebase Cloud Messaging API Admin)
  yapıştırılır ve etkinleştirilir. Mesajlar yalnız veri iletisidir: `data.title`, `data.message`,
  `data.body` = `{"kind","screen","id"}` JSON metni, `channelId: default`; uygulama dokunulan bildirimi ilgili ekrana açar.
- Bildirim simgesi: `assets/notification-icon.png` (beyaz siluet), renk `#C8A15A`.
- Bu ayarlar yerel (native) olduğu için Android'de yeni AAB/APK gerekir; OTA yetmez.
