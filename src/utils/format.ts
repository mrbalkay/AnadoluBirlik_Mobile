/** Türkçe para/tarih biçimleri. Saf fonksiyonlar — testleri format.test.ts'de. */

const AYLAR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const AYLAR_UZUN = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

/** 1850 → "₺1.850", 22200.5 → "₺22.200,50" (kuruş varsa gösterilir) */
export function formatTL(value: number | null | undefined, opts: { cents?: boolean } = {}): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const negative = value < 0;
  const abs = Math.abs(value);
  const showCents = opts.cents ?? Math.round(abs * 100) % 100 !== 0;
  const fixed = abs.toFixed(showCents ? 2 : 0);
  const [whole, frac] = fixed.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negative ? '-' : ''}₺${grouped}${frac ? ',' + frac : ''}`;
}

/** "2026-12-08" → Date (yerel gece yarısı; saat dilimi kaymasını önler) */
export function parseDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** "2026-12-08" → "08.12.2026" */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = parseDate(iso);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}.${mm}.${d.getFullYear()}`;
}

/** "2026-12-15" → "15 Ara" */
export function formatShortDate(iso: string): string {
  const d = parseDate(iso);
  return `${d.getDate()} ${AYLAR[d.getMonth()]}`;
}

/** "2026-12-15" → "15 Aralık 2026" */
export function formatLongDate(iso: string): string {
  const d = parseDate(iso);
  return `${d.getDate()} ${AYLAR_UZUN[d.getMonth()]} ${d.getFullYear()}`;
}

/** Bugünden hedef tarihe kalan gün (negatif = geçti) */
export function daysUntil(iso: string, today: Date = new Date()): number {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((parseDate(iso).getTime() - t.getTime()) / 86_400_000);
}

/** Bildirim listesi için göreli zaman: "09:00", "Dün", "Pzt", "12.11.2026" */
export function relativeTime(isoDateTime: string, now: Date = new Date()): string {
  const d = new Date(isoDateTime);
  if (Number.isNaN(d.getTime())) return '';
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((startOf(now) - startOf(d)) / 86_400_000);
  if (diffDays <= 0) {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  if (diffDays === 1) return 'Dün';
  if (diffDays < 7) return ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'][d.getDay()];
  return formatDate(isoDateTime.slice(0, 10));
}

/** Bildirimleri "Bugün / Bu hafta / Daha önce" kümelerine ayırır */
export function dayBucket(isoDateTime: string, now: Date = new Date()): 'BUGÜN' | 'BU HAFTA' | 'DAHA ÖNCE' {
  const d = new Date(isoDateTime);
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((startOf(now) - startOf(d)) / 86_400_000);
  if (diffDays <= 0) return 'BUGÜN';
  if (diffDays < 7) return 'BU HAFTA';
  return 'DAHA ÖNCE';
}

/** Saate göre selam */
export function greeting(now: Date = new Date()): string {
  const h = now.getHours();
  if (h < 5) return 'İyi geceler,';
  if (h < 12) return 'Günaydın,';
  if (h < 18) return 'İyi günler,';
  return 'İyi akşamlar,';
}

/** Poliçe süresinin geçen yüzdesi (0–100) */
export function elapsedPercent(start: string, end: string, today: Date = new Date()): number {
  const s = parseDate(start).getTime();
  const e = parseDate(end).getTime();
  if (e <= s) return 100;
  const p = ((today.getTime() - s) / (e - s)) * 100;
  return Math.max(0, Math.min(100, Math.round(p)));
}

/** "Ayşe Yılmaz" → "AY" */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toLocaleUpperCase('tr-TR'))
    .join('');
}

/** "+905321112233" → WhatsApp için "905321112233" */
export function waNumber(e164: string): string {
  return e164.replace(/\D/g, '');
}
