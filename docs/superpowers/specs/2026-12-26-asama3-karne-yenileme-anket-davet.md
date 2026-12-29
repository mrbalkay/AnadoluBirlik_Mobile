# Aşama 3 — Sigorta karnesi, tek dokunuşla yenileme, memnuniyet anketi, arkadaşını davet

Hazırlayan: Mehmet BALKAY · 2026-12-26 · Kullanıcı onayı: "Tüm önerilerini sırasıyla hayata geçir"
Ek kural (kullanıcı): müşteri uygulamasında temsilciyi ilgilendiren her olay CRM'de karşılığını bulur.

## A. Sigorta karnesi
CRM müşterinin poliçelerini ve Bilgilerim verisini (aile, araç, konut, evcil hayvan) karşılaştırıp eksikleri çıkarır.

| Kural | Sonuç |
|---|---|
| Konut var (homes / owns_home), yürürlükte DASK yok | `missing`, zorunlu, ürün `dask` |
| Konut var, konut sigortası yok | `suggested`, ürün `konut` |
| Her araç için yürürlükte trafik yok | `missing`, zorunlu, ürün `trafik`, `for: plaka` |
| Her araç için kasko yok | `suggested`, ürün `kasko`, `for: plaka` |
| Eş / çocuk var, aile sağlık (TSS/ÖSS) poliçesinde değil | `suggested`, ürün `tss`, `for: kişi adı` |
| Evcil hayvan var, evcil hayvan sigortası yok | `suggested`, ürün `evcil` |
| Yürürlükte ve 60 gün içinde biten poliçe | `expiring` |
| Karşılanan her şey | `ok` |

Puan = karşılanan ağırlık / toplam ağırlık × 100 (zorunlu 3, öneri 1). Müşteri verisi yoksa puan yerine "Bilgilerinizi
tamamlayın" çağrısı.

**API:** `GET coverage-report` → `{score: int|null, summary: string, items: [{id, status: 'missing'|'suggested'|'expiring'|'ok',
product, title, reason, for: string|null, mandatory: bool, policy_id: int|null}]}`.
**Mobil:** "Sigorta karnem" ekranı (puan halkası, eksikler, tamamlananlar); her eksikte **Teklif iste** → mevcut
`quote/request` (`{type: product, note: 'Sigorta karnesinden: <başlık>', document_ids: []}`), ana ekranda karne kartı.
**CRM:** karne müşteri kartında (puan + eksikler) ve temsilcinin "Çapraz satış fırsatları" listesinde; karneden gelen
teklif talebi mevcut teklif talebi akışına (mesaj + uyarı) "Sigorta karnesinden" etiketiyle düşer.

## B. Tek dokunuşla yenileme onayı
Temsilci CRM'de bitişi yaklaşan poliçe için **yenileme teklifi** hazırlar (müşteri kartı / Yenileme takibi ekranı):
şirket, prim, teminat notu, önerilen işareti, geçerlilik tarihi; birden çok seçenek.

**API:**
- `GET renewals` → `[{id, policy_id, policy_type, subject, end_date, current: {company, premium}|null,
   offers: [{index, company, premium, note, recommended}], valid_until, status: 'waiting'|'accepted'|'declined'|'expired',
   accepted_index: int|null, created_at}]`
- `POST renewals/{id}/accept` `{offer_index}` → güncel kayıt · "Onayınız temsilcinize iletildi. Poliçeniz hazırlanınca haber vereceğiz."
- `POST renewals/{id}/decline` `{reason?}` → güncel kayıt
- Bildirim: teklif hazırlanınca `kind: 'renewal_offer'`, `screen: 'renewal'`, `id`.
**Mobil:** Yenileme teklifi ekranı (karşılaştırmalı kartlar, mevcut prime göre fark, Onaylıyorum / Temsilciyle görüş /
İstemiyorum); poliçe detayında ve ana ekranda "Yenileme teklifiniz hazır" şeridi.
**CRM:** onayda temsilciye sesli uyarı zinciri (müşteri mesajlarıyla aynı; 30 dk → Patron + Müdür), görev; ret
sebebiyle yenileme takibine not; Patron/Müdür raporunda gönderilen / onaylanan / reddedilen teklif sayıları.

## C. Memnuniyet anketi ve mağaza puanı
CRM şu olaylarda anket açar: hasar dosyası `paid`/`closed`, yenileme teklifi onaylandı (poliçe kesilince), ilk 30
günü dolan yeni müşteri. Push `kind: 'survey'`, `screen: 'survey'`, `id`.
**API:** `GET surveys/pending` → `[{id, context: 'claim'|'renewal'|'welcome', title, question}]`;
`POST surveys/{id}` `{score: 1..5, comment?}` → `{ask_store_review: bool}` (puan ≥ 4 ise true).
**Mobil:** uygulama açılışında bekleyen anket varsa alt pencere (5 yıldız + yorum); `ask_store_review` true ise
mağaza puanlama penceresi (`expo-store-review`; yerel modül yoksa atlanır).
**CRM:** puan ≤ 2 → Patron ve temsilciye anında uyarı ("Memnuniyetsiz müşteri"); Firma Yönetimi → Memnuniyet
raporu (ortalama puan, temsilci kırılımı, yorumlar).

## D. Arkadaşını davet et
**API:** `GET referral` → `{code, link, message, invited: int, converted: int}`; link CRM'deki herkese açık sayfa
`https://<crm>/davet/<code>`: ad, telefon, ilgilendiği ürün, KVKK onayı → lead oluşur, **davet eden müşterinin
temsilcisine** atanır, kaynak "Müşteri daveti (<müşteri adı>)"; temsilciye bildirim.
**Mobil:** "Arkadaşını davet et" kartı (Hesabım ve ana ekran): paylaş (sistem paylaşım penceresi), davet sayıları.
Ödül/hediye yok (mevzuat); metin yalnız tanıtım.

## Bildirim türleri ve ekranlar
`kind`: `renewal_offer`, `survey`; `screen`: `renewal`, `survey`.
