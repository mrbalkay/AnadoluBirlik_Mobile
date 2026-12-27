/**
 * Seyahat modu — plan yalnız telefonda durur. Acil numaralar ve Schengen bilgisi hazır listedir;
 * vize kuralı YAZILMAZ (sık değişir), konsolosluktan doğrulanması istenir.
 */
import type { PolicySummary } from '../api/types';
import { formatDate } from './format';

export type Country = { code: string; name: string; flag: string; emergency: string; schengen?: boolean };
export type Trip = { country: string; start: string; end: string; people: number; car: boolean; done: string[]; quoted?: boolean };

const c = (code: string, name: string, emergency = '112', schengen = false): Country => ({
  code,
  name,
  emergency,
  schengen,
  flag: code.length === 2 ? String.fromCodePoint(...[...code].map((x) => 0x1f1a5 + x.charCodeAt(0))) : '',
});

export const COUNTRIES: Country[] = [
  c('DE', 'Almanya', '112', true), c('US', 'ABD', '911'), c('AL', 'Arnavutluk'), c('AU', 'Avustralya', '000'), c('AT', 'Avusturya', '112', true),
  c('AZ', 'Azerbaycan'), c('AE', 'Birleşik Arap Emirlikleri', '999 polis · 998 ambulans'), c('BE', 'Belçika', '112', true),
  c('BA', 'Bosna Hersek', '122 polis · 124 ambulans'), c('BG', 'Bulgaristan', '112', true), c('CZ', 'Çekya', '112', true), c('CN', 'Çin', '110 polis · 120 ambulans'),
  c('DK', 'Danimarka', '112', true), c('FI', 'Finlandiya', '112', true), c('FR', 'Fransa', '112', true), c('GE', 'Gürcistan'), c('HR', 'Hırvatistan', '112', true),
  c('NL', 'Hollanda', '112', true), c('GB', 'İngiltere', '999'), c('ES', 'İspanya', '112', true), c('SE', 'İsveç', '112', true), c('CH', 'İsviçre', '112', true),
  c('IT', 'İtalya', '112', true), c('JP', 'Japonya', '110 polis · 119 ambulans'), c('CA', 'Kanada', '911'), c('ME', 'Karadağ'),
  c('KKTC', 'Kuzey Kıbrıs (KKTC)', '155 polis · 112 ambulans'), c('MK', 'Kuzey Makedonya'), c('HU', 'Macaristan', '112', true), c('EG', 'Mısır', '122 polis · 123 ambulans'),
  c('NO', 'Norveç', '112 polis · 113 ambulans', true), c('PL', 'Polonya', '112', true), c('PT', 'Portekiz', '112', true), c('RO', 'Romanya', '112', true), c('RU', 'Rusya'),
  c('RS', 'Sırbistan'), c('SK', 'Slovakya', '112', true), c('SI', 'Slovenya', '112', true), c('SA', 'Suudi Arabistan', '911 · 997 ambulans'), c('TH', 'Tayland', '191 polis · 1669 ambulans'),
  c('UA', 'Ukrayna'), c('GR', 'Yunanistan', '112', true),
];
export const OTHER: Country = { code: 'XX', name: 'Başka bir ülke', emergency: '', flag: '' };
export const countryOf = (code: string) => COUNTRIES.find((x) => x.code === code) ?? OTHER;

const fold = (s: string) => s.toLocaleLowerCase('tr-TR').replace(/[ıİ]/g, 'i').normalize('NFKD').replace(/[̀-ͯ]/g, '');
export const searchCountries = (q: string) => {
  const k = fold(q.trim());
  return k ? COUNTRIES.filter((x) => fold(x.name).split(' ').some((w) => w.startsWith(k)) || fold(x.name).startsWith(k)) : [];
};

/** Dışişleri Bakanlığı Konsolosluk Çağrı Merkezi (7/24, yurt dışından) */
export const CONSULAR = '+903122922929';

export const addMonths = (iso: string, n: number) => {
  const [y, m, d] = iso.split('-').map(Number);
  const last = new Date(y, m - 1 + n + 1, 0).getDate();
  const t = new Date(y, m - 1 + n, Math.min(d, last));
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

/** Pasaport uyarısı; tarih yoksa null. Schengen: dönüşten sonra en az 3 ay geçerli olmalı. */
export function passportWarning(expiry: string | null | undefined, trip: Trip): string | null {
  if (!expiry) return null;
  if (expiry < trip.end) return `Pasaportunuz ${formatDate(expiry)} tarihinde, dönüşünüzden önce bitiyor.`;
  if (countryOf(trip.country).schengen && expiry < addMonths(trip.end, 3)) return `Pasaportunuz ${formatDate(expiry)} tarihinde bitiyor. Schengen ülkeleri dönüşten sonra en az 3 ay geçerlilik ister.`;
  if (expiry < addMonths(trip.end, 6)) return `Pasaportunuz ${formatDate(expiry)} tarihinde bitiyor. Birçok ülke en az 6 ay geçerlilik ister; gitmeden doğrulayın.`;
  return null;
}

/** Yolculuğun tamamını kapsayan seyahat poliçesi */
export const travelPolicy = (list: PolicySummary[], trip: Trip) =>
  list.find((p) => (p.type_code === 'SYH' || /seyahat/i.test(p.type)) && p.status !== 'cancelled' && p.start_date <= trip.start && p.end_date >= trip.end) ?? null;

export const nights = (t: Trip) => Math.round((Date.parse(t.end) - Date.parse(t.start)) / 86_400_000);

/** Temsilciye giden not; CRM bu önekle ayırır (QuoteController::SEYAHAT_PREFIX) */
export const quoteNote = (t: Trip) =>
  ['Seyahat planı: ' + countryOf(t.country).name, `${formatDate(t.start)} – ${formatDate(t.end)}`, `${t.people} kişi`, countryOf(t.country).schengen ? 'Schengen (en az 30.000 € teminat)' : null, t.car ? 'kendi aracıyla (Yeşil Kart gerekli)' : null]
    .filter(Boolean)
    .join(' · ');

export type Todo = { id: string; label: string; hint?: string };
export function checklist(t: Trip): Todo[] {
  const k = countryOf(t.country);
  return [
    { id: 'visa', label: 'Vize gerekip gerekmediğine baktım', hint: 'Kurallar değişir; ülkenin konsolosluğundan doğrulayın.' },
    { id: 'insurance', label: k.schengen ? 'Seyahat sağlık sigortası (en az 30.000 €)' : 'Seyahat sağlık sigortası', hint: k.schengen ? 'Schengen vizesi için zorunlu.' : undefined },
    ...(t.car ? [{ id: 'green', label: 'Yeşil Kart', hint: 'Trafik poliçenizin yurt dışı belgesi; temsilcinizden isteyin.' }] : []),
    { id: 'copies', label: 'Pasaport ve poliçenin kopyası telefonumda' },
    { id: 'meds', label: 'İlaçlarım ve reçetem yanımda' },
    { id: 'bank', label: 'Kartım yurt dışına açık' },
    { id: 'roaming', label: 'Telefon paketim hazır' },
    { id: 'home', label: 'Evde su, gaz ve pencereler kapalı' },
  ];
}
