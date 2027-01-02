# Aşama 2 — Hasar bildirimi ve takibi, acil durum, rehberler

Hazırlayan: Mehmet BALKAY · 2026-12-26 · Kullanıcı onayı: "Tüm önerilerini sırasıyla hayata geçir"
Ek kural (kullanıcı): müşteri uygulamasında temsilciyi ilgilendiren her olay CRM'de karşılığını bulur.

## A. Hasar bildirimi (CRM'deki mevcut hasar modülü: `crm_claims`, `App\Models\Claim`, portal hasar formu)
Mobil akış (5 adım, tek ekranda adım adım):
1. **Poliçe** — yürürlükteki poliçeler (sağlık poliçeleri hariç: sağlıkta anlaşmalı kurumlar gösterilir).
2. **Olay türü** — Kaza (`accident`), Hırsızlık (`theft`), Yangın (`fire`), Doğal afet (`natural_disaster`),
   Cam / diğer hasar (`damage`), Diğer (`other`). Yaralı var mı? Evet → ekranda **112'yi ara** düğmesi.
3. **Ne zaman, nerede** — tarih + saat (varsayılan: şimdi), olay yeri metni, isteğe bağlı **konumumu ekle**
   (cihazda konum modülü varsa).
4. **Ayrıntı** — açıklama; kazada: karşı taraf var mı, karşı plaka, tutanak türü (anlaşmalı tutanak / polis
   tutanağı / yok).
5. **Fotoğraflar** — en çok 10 fotoğraf ya da PDF (kamera, galeri, dosya); mevcut belge yükleme ucuyla
   `doc_type: 'hasar'` olarak yüklenir, sonra hasara bağlanır.
Gönder → "Hasar bildiriminiz alındı. Temsilciniz en kısa sürede sizi arayacak." → Hasar detayına gider.

**Hasarlarım** (Poliçeler sekmesinden ve ana ekrandan): dosya listesi; detayda durum adımları
Beklemede → İşlemde → Onaylandı / Reddedildi → Ödendi → Kapatıldı, zaman çizelgesi (tarih, durum, not),
belgeler, onaylanan/ödenen tutar, **Temsilciyi ara / yaz** ve **Fotoğraf ekle**.

### CRM karşılığı
- Müşteriden gelen hasar `crm_claims`'e yazılır: `status: pending`, `claim_date: bugün`, ayrıntılar
  `description` + `timeline_json` (ilk kayıt "Müşteri uygulamadan bildirdi"), `priority: urgent` yaralı varsa.
  Kaynak (app/portal) ve konum saklanır.
- **Temsilci uyarısı:** müşteri mesajlarındaki sesli uyarı penceresi ve WhatsApp yönlendirmesiyle aynı
  zincir (CustomerMessages): temsilci → müsait değilse Patron; 30 dakikada yanıtlanmazsa (personel dosyayı
  açınca / durum değiştirince "yanıtlandı" sayılır) Patron + Müdür.
- Personel durum değiştirdiğinde ya da not eklediğinde müşteriye push + bildirim merkezi
  (`kind: 'claim_update'`, `screen: 'claim'`, `id: claim id`) ve zaman çizelgesine kayıt.
- Hasar dosyası müşteri kartında ve mevcut Hasar listesinde "Uygulamadan" etiketiyle görünür.

### API (customer/v1)
- `GET claims` → `ClaimSummary[]`: `{id, claim_number, policy_id, policy_type, policy_number, subject, type,
   type_label, incident_date, status, status_label, created_at, updated_at}`
- `GET claims/{id}` → `ClaimDetail` = Summary + `{description, location, lat, lng, injured, other_party,
   other_plate, report_type, amount, approved_amount, paid_amount, timeline: [{at, status, status_label, note}],
   documents: [{id, title, mime, size}]}`; belgeler `GET documents/{id}` ile indirilir.
- `POST claims` gövde: `{policy_id, type, incident_date: 'YYYY-MM-DD', incident_time?: 'HH:MM', location,
   lat?, lng?, description, injured: bool, other_party: bool, other_plate?, report_type?: 'agreed'|'police'|'none',
   document_ids: number[]}` → `ClaimDetail` · mesaj yukarıda. 422: `invalid_policy`, `invalid_type`,
   `invalid_date` (gelecek tarih olmaz), `missing_description`, `too_many_documents` (> 10).
- `POST claims/{id}/documents` gövde `{document_ids: number[]}` → `ClaimDetail` (temsilciye bilgi).
- Belge türlerine `hasar` eklenir (`POST documents` doc_type).

## B. Acil durum ekranı
Ana ekranda ve hasar akışında **Acil durum** düğmesi:
- 112 Acil, 155 Polis, 156 Jandarma, 110 İtfaiye (tek dokunuş arama).
- Yürürlükteki kasko/trafik poliçelerinin sigorta şirketi **asistans / çağrı merkezi** (CRM'deki çağrı merkezi
  numarası) — "Çekici ve yol yardımı".
- Temsilci: ara, WhatsApp'a **konumumu gönder** (konum modülü varsa harita bağlantısıyla, yoksa metinle).
- Kısayol: **Hasar bildir**, **Kazada ilk 10 dakika** rehberi.

## C. Rehberler (uygulama içi, OTA ile güncellenir)
Kazada ilk 10 dakika · Anlaşmalı kaza tespit tutanağı nasıl doldurulur · Araç çalınırsa · Deprem çantası ve
deprem anı · Su baskını ve yangında konut · Sağlıkta provizyon ve anlaşmalı kurum. Kısa, maddeli, ilgili
düğmelerle (ara, hasar bildir, anlaşmalı kurumlar).

## Teknik notlar
- Konum için `expo-location` eklenir (yerel modül; yeni mağaza sürümünde gelir). OTA ile güncellenen eski
  sürümlerde modül yoksa "konumumu ekle" gizlenir; uygulama çökmez.
- Demo arka ucu `claims` uçlarını uygular (App Store/Play incelemesi).
