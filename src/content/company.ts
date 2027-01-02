/**
 * Şirket bilgileri, site sayfaları ve sosyal medya — "Hakkımızda ve iletişim" ekranının içeriği.
 * Metinler uygulamaya kopyalanmaz: sayfa her açılışta siteden okunur (utils/webPage.ts), böylece
 * sitede değişen sözleşme uygulamada da değişir.
 */
import type { IconName } from '../components/Icon';

export const SITE = 'https://anadolubirliksigorta.com.tr';

export const OFFICE = {
  legalName: 'ANADOLU BİRLİK SİGORTA ARACILIK HİZMETLERİ LİMİTED ŞİRKETİ',
  phone: '0312 354 64 50',
  email: 'bilgi@anadolubirliksigorta.com.tr',
  address: 'Meşrutiyet Mh. Konur Sk. No: 57 D:4 Kızılay, Çankaya / Ankara',
  hours: 'Pazartesi – Cuma, 09:00 – 18:00',
  map: 'https://www.google.com/maps/search/?api=1&query=Anadolu%20Birlik%20Sigorta&query_place_id=ChIJSz9L1lFP0xQRV3jjxAoVamM',
  review: 'https://search.google.com/local/writereview?placeid=ChIJSz9L1lFP0xQRV3jjxAoVamM',
};

export type SitePage = { slug: string; title: string; note?: string; url: string; group: 'about' | 'legal' };

/** Mağazalardaki gizlilik politikası adresiyle aynı (CRM: views/portal/privacy.php) */
export const PRIVACY_SLUG = 'gizlilik';

export const PAGES: SitePage[] = [
  { slug: 'hakkimizda', title: 'Hakkımızda', url: `${SITE}/hakkimizda`, group: 'about' },
  { slug: PRIVACY_SLUG, title: 'Gizlilik Politikası', note: 'Bu uygulama ve müşteri portalı', url: 'https://portal.anadolubirliksigorta.com.tr/gizlilik', group: 'legal' },
  { slug: 'kullanici-sozlesmesi', title: 'Kullanıcı Sözleşmesi', url: `${SITE}/kullanici-sozlesmesi`, group: 'legal' },
  { slug: 'kvkk', title: 'KVKK Aydınlatma ve Açık Rıza', url: `${SITE}/kvkk`, group: 'legal' },
  { slug: 'mesafeli-satis', title: 'Mesafeli Satış Ön Bilgilendirme', url: `${SITE}/mesafeli-satis-on-bilgilendirme`, group: 'legal' },
  { slug: 'site-gizlilik', title: 'İnternet Sitesi Gizlilik Politikası', url: `${SITE}/gizlilik-politikasi`, group: 'legal' },
  { slug: 'cerez', title: 'Çerez Politikası', note: 'İnternet sitemiz için', url: `${SITE}/cerez-politikasi`, group: 'legal' },
];

const bare = (u: string) => u.replace(/^https?:\/\/(www\.)?/i, '').replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();

/** Metnin içindeki bağlantı bizim sayfalarımızdan biriyse uygulamada açılır */
export const pageForUrl = (url: string) => PAGES.find((p) => bare(p.url) === bare(url));

export type SocialKey = 'instagram' | 'facebook' | 'youtube' | 'linkedin' | 'x' | 'tiktok';
export const SOCIAL: { key: SocialKey; label: string; icon: IconName }[] = [
  { key: 'instagram', label: 'Instagram', icon: 'instagram' },
  { key: 'facebook', label: 'Facebook', icon: 'facebook' },
  { key: 'youtube', label: 'YouTube', icon: 'youtube' },
  { key: 'linkedin', label: 'LinkedIn', icon: 'linkedin' },
  { key: 'x', label: 'X', icon: 'x' },
  { key: 'tiktok', label: 'TikTok', icon: 'tiktok' },
];

/** CRM'e bağlanılamadığında ya da orada adres girilmemişken gösterilen hesaplar */
const KNOWN: Partial<Record<SocialKey, string>> = {
  instagram: 'https://www.instagram.com/anadolubirliksigorta',
  youtube: 'https://www.youtube.com/@AnadoluBirlikSigorta',
};

/** Adresler CRM'den gelir (Yönetim Ayarları → Genel → Sosyal Medya). Orada bir adres bile varsa yalnız o liste geçerlidir. */
export function socialLinks(fromCrm: Partial<Record<string, string>> | null | undefined) {
  const ok = (u: unknown): u is string => typeof u === 'string' && /^https:\/\/\S+$/.test(u);
  const crm = SOCIAL.some((s) => ok(fromCrm?.[s.key])) ? fromCrm! : KNOWN;
  return SOCIAL.flatMap((s) => (ok(crm[s.key]) ? [{ ...s, url: crm[s.key] as string }] : []));
}
