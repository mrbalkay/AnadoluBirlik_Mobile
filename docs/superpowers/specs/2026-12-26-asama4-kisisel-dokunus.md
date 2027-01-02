# Aşama 4 — Kişisel dokunuş: kutlamalar, kasko değeri, dijital poliçe kartı, karanlık mod, widget

Hazırlayan: Mehmet BALKAY · 2026-12-26 · Kullanıcı onayı: "Tüm önerilerini sırasıyla hayata geçir"
Ek kural (kullanıcı): müşteri uygulamasında temsilciyi ilgilendiren her olay CRM'de karşılığını bulur.

## A. Doğum günü ve poliçe yıldönümü
- **CRM (zamanlayıcı, günde bir, 10:00):** doğum günü olan müşteriye push + bildirim merkezi
  (`kind: 'celebration'`, `screen: null`): "Doğum gününüz kutlu olsun, <Ad>! Temsilciniz <Temsilci> ve AnadoluBirlik
  ailesi olarak sağlıklı nice yıllar dileriz." Müşteriyle ilk poliçenin yıldönümünde: "Bizimle <n>. yılınız…".
  Temsilciye aynı gün CRM bildirimi ("Bugün doğum günü olan müşterileriniz: …", tek bildirimde liste) ve BUGÜNÜM'de
  "Bugün kutlanacaklar" listesi (arayıp kutlamak için).
- Müşteri tercihi: `life_reminders` kapalıysa kutlama push'u da gitmez (bildirim merkezine yine yazılır).
- **API:** `GET home` yanıtına `celebration: {kind: 'birthday'|'anniversary', title, message, years: int|null} | null`.
- **Mobil:** ana ekranda kutlama kartı (temsilcinin fotoğrafı/logosu, mesaj, "Teşekkürler" ile kapat; o gün bir
  daha gösterilmez).

## B. Aracın kasko değeri
- **CRM:** Firma Yönetimi → **Kasko Değer Listesi**: TSB'nin aylık yayımladığı Excel/CSV yüklenir (marka kodu, tip
  kodu, marka, tip, model yılı → değer). Müşteri araçları `brand_model` + `model_year` ile eşleştirilir (marka adı +
  model metni katlanarak; eşleşmezse personel araç kartında listeden seçer, seçim saklanır).
- **API:** `GET profile` → `vehicles[i].kasko_value: {amount: number, list_month: 'YYYY-MM', match: string} | null`.
- **Mobil:** Araçlarım'da her aracın altında "Kasko değeri ≈ ₺… (Ocak 2027 listesi)"; değer kasko poliçesindeki
  araç bedelinin %10'undan fazla üstündeyse "Teminatınız düşük kalmış olabilir · Temsilcime sor" önerisi.
- **CRM karşılığı:** temsilciye "Kasko bedeli güncellenmeli" fırsat listesi (değer farkı ≥ %10).

## C. Dijital poliçe kartı
- **Uygulama içi kart (bu aşamada):** poliçe detayında **Poliçe kartı**: tam ekran, şirket, poliçe no, sigortalı,
  plaka/konu, başlangıç–bitiş, çağrı merkezi, doğrulama QR'ı (CRM'deki herkese açık doğrulama sayfası
  `https://<crm>/dogrula/<token>`: poliçe geçerli mi, bitiş tarihi — kişisel veri göstermez). Çevrimdışıyken son
  görülen kart gösterilir.
- **Apple Wallet / Google Wallet (hesap ayarı gerektirir):** Apple Developer'da Pass Type ID + sertifika, Google
  Pay & Wallet Console'da yayıncı hesabı. Hesaplar açılınca CRM `.pkpass` üretir ve "Wallet'a ekle" düğmesi gelir.
- **API:** `GET policies/{id}/card` → `{policy_number, company, insured, subject, start_date, end_date,
  call_center, verify_url, issued_at}`.

## D. Karanlık mod — tamamlandı (Hesabım → Görünüm: Sistem / Açık / Koyu).

## E. Ana ekran widget'ı (yeni mağaza sürümü gerektirir)
"Kasko bitişine 12 gün", sonraki taksit ve en yakın hatırlatma. Android: `react-native-android-widget`; iOS: WidgetKit
hedefi (Expo config eklentisi) + uygulama grubu. Veri `GET reminders` + `GET home`'dan, uygulama açıldıkça yazılır.
Mağaza sürümü alınırken eklenecek; OTA ile gelmez.
