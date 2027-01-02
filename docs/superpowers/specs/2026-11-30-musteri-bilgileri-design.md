# Müşteri bilgileri (Ailem, Araçlarım, Konutlarım, Bilgilerim, İzinlerim) — Tasarım

Hazırlayan: Mehmet BALKAY · Tarih: 2026-11-30 · Durum: onaylandı (taslak v2 + "Konutlarım'ı da ekle")
Taslak: https://claude.ai/artifact/JFnTzQraX4Ef6B4MBFShe9 (artboard 9–14)

## Amaç
Müşteri kendi bilgilerini uygulamadan görüp düzenler; CRM'deki veri güncel kalır, teklif formları
kendiliğinden dolar. Her değişiklik CRM'de loglanır ve Patron'a bilgi olarak gider.

## Kapsam
- Ana ekran: Hasar Bildir kalkar. Teklif Al (lacivert) ve Belgelerim (altın) renkli; altında
  Ailem, Araçlarım, Konutlarım, Bilgilerim, İzinlerim (beyaz kart, renkli ikon dairesi).
- Temsilci fotoğrafı yoksa lacivert daire içinde logo; varsa fotoğraf.
- Yeni ekranlar: Bilgilerim, Ailem, Araçlarım, Konutlarım, İzinlerim.
- CRM: değişiklik kaydı + onay ekranı (Müşteri Bilgi Değişiklikleri), Patron bildirimi, temsilci uyarısı,
  kanal bazlı ticari ileti izinleri.

Kapsam dışı: İYS'ye otomatik gönderim (CRM yalnız kaydeder), müşterinin kendi şifresini değiştirmesi,
belge yükleme akışında değişiklik.

## Karma onay kuralı (kullanıcı kararı: C)
| Bölüm | Alanlar | Mod |
|---|---|---|
| contact | phone, email, address, city, district, occupation | **anında** |
| consents | sms, whatsapp, email, call | **anında** |
| identity | first_name, last_name, tc_identity, birth_date, gender | onay |
| spouse | name, tc_identity, birth_date, gender | onay |
| children | liste: name, birth_date, tc_identity, gender | onay |
| pets | liste: name, type, breed, age | onay *(bizim kararımız: aile bölümünün parçası, tek kural)* |
| vehicles | liste: plate, brand_model, model_year, type, document_serial, sasi_no, motor_no | onay |
| homes | liste: uavt_code, has_dask, dask_expiry, has_konut, konut_expiry | onay |

- Anında modda da talep kaydı açılır (`status=applied`), böylece tek bir log tablosu olur.
- Bölüm başına en fazla bir bekleyen talep: yenisi gelirse eskisi `superseded` olur.
- Liste bölümlerinde istemci bölümün TAMAMINI yeni hâliyle gönderir; CRM eski hâli de saklar.
- Onay/ret: temsilci (kendi müşterisi), Müdür ve Patron. Ret notu müşteriye gider.

## Bildirimler
- Her talep (anında ya da onaylı): Patron'a CRM içi bildirim ("bilgi" türü). Temsilciye de bilgi.
- Onay gereken talep: temsilciye eylem bildirimi; mevcut müşteri mesajı uyarı/eskalasyon zinciri
  (30 dk → Patron + Müdür) kullanılır.
- Onay/ret sonucu: müşteriye push + uygulama/portal bildirimi (CustomerPush, tek bildirim merkezi).

## API sözleşmesi (customer/v1, Bearer)
`GET profile` →
```json
{
  "contact":  {"phone":"+90532...","email":"..","address":"..","city":"İstanbul","district":"Kadıköy","occupation":"Mimar"},
  "identity": {"first_name":"Elif","last_name":"Kaya","tc_identity":"123******90","birth_date":"1988-03-14","gender":"female"},
  "spouse":   {"name":"Can Kaya","tc_identity":"..","birth_date":"1986-07-02","gender":"male"} | null,
  "children": [{"name":"Deniz Kaya","birth_date":"2016-05-11","tc_identity":null,"gender":"male"}],
  "pets":     [{"name":"Pamuk","type":"Kedi","breed":"British Shorthair","age":"3"}],
  "vehicles": [{"plate":"34 ABC 123","brand_model":"Renault Clio","model_year":"2021","type":"Otomobil","document_serial":"GA123456","sasi_no":"..","motor_no":".."}],
  "homes":    [{"uavt_code":"1234567890","has_dask":1,"dask_expiry":"2027-01-10","has_konut":0,"konut_expiry":null}],
  "consents": {"kvkk":{"given":true,"at":"2025-03-12T10:00:00+03:00","channel":"web","text_url":"https://anadolubirliksigorta.com.tr/kvkk"},
               "channels":{"sms":true,"whatsapp":true,"email":false,"call":false}},
  "pending":  {"identity":{"id":12,"created_at":"..","data":{...}}, "children": null, ...}
}
```
- TC kimlik numaraları yanıtta maskelenir (ilk 3 + son 2); istemci TC alanını boş bırakırsa "değişmedi"
  sayılır (maskeli değer geri gönderilmez).
- `PUT profile/contact` gövde: contact alanlarından herhangileri → `{profile}` (güncel GET gövdesi),
  mesaj "Bilgileriniz güncellendi.". Doğrulama: e-posta biçimi, TR telefon (e164), il listesi.
  422 `invalid_email` / `invalid_phone` / `duplicate_phone` (başka müşteride kayıtlıysa).
- `PUT profile/consents` gövde: `{"sms":bool,"whatsapp":bool,"email":bool,"call":bool}` (kısmi) → `{profile}`.
- `POST profile/requests` gövde: `{"section":"identity|spouse|children|pets|vehicles|homes","data":<bölümün yeni hâli>,"note":"?"}`
  → `{"request_id":12,"profile":{...}}`, mesaj "Talebiniz temsilcinize iletildi. Onaylanınca güncellenecek."
  `spouse` için `data:null` = eşi kaldır. 422 `invalid_section`, `nothing_changed`, alan doğrulama kodları.
- `DELETE profile/requests/{id}` → bekleyen talebi müşteri geri çeker (`status=cancelled`).

## CRM şeması
- `crm_customer_change_requests`: id, customer_id, section, mode(direct|approval), status
  (applied|pending|rejected|superseded|cancelled), old_json, new_json, note, decided_by, decided_at,
  decision_note, source(app|portal), created_at. İndeks: (customer_id, section, status), (status, created_at).
- `crm_customer_channel_consents`: customer_id, channel(sms|whatsapp|email|call), granted, updated_at,
  source. PK (customer_id, channel). `crm_customers.commercial_consent` = herhangi bir kanal açık
  (mevcut kampanya/WhatsApp gönderimi bu bayrağa bakmaya devam eder).
- Uygulama (apply), personel mobil API'sinin müşteri güncelleme yoluyla aynı köprüden yürür
  (CustomerFormBridge: virgüllü sütunlar, aile/evcil tabloları, UAVT) ve ActivityLog::diff yazar.

## CRM ekranı
Firma Yönetimi → **Müşteri Bilgi Değişiklikleri** (Patron, Müdür; temsilci kendi müşterileri):
sekmeler Tümü / Onay bekleyenler / Uygulananlar; satırda zaman, müşteri, bölüm, eski→yeni özet, durum,
Onayla / Reddet (not). Müşteri kartında da bekleyen talep rozeti.

## Mobil
- `src/app/profile/{index(Bilgilerim),family,vehicles,homes,consents}.tsx`, ortak düzenleme sayfaları
  (Modal form). `useProfile`, `useSaveContact`, `useSaveConsents`, `useProfileRequest`, `useCancelRequest`.
- Demo arka ucu aynı sözleşmeyi uygular (App Store incelemesi için).
- Ana ekran düğmeleri: Teklif Al + Belgelerim geniş renkli satır; altında 5 profil kartı (3+2).

## Kurucuya bırakılanlar
Form ayrıntıları (tarih seçici, il listesi), boş durum metinleri, CRM ekranının küçük düzeni.
