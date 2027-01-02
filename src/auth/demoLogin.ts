/**
 * Mağaza incelemesi (Google Play, App Store) için demo girişi: örnek verilerle,
 * sunucuya bağlanmadan bütün ekranları açar.
 *
 * Şifreler açık yazılmaz, SHA-256 özeti tutulur: depo herkese açık ve demo hesabı
 * CRM'de de gerçek bir müşteri. CRM'de şifre değişirse yeni özet buraya eklenir.
 * Eklenmese de giriş bozulmaz: tanınmayan şifre gerçek sunucuya sorulur (AuthContext).
 */
import { DEMO_EMAIL } from '../api/client';

const DEMO_HASHES = [
  '6c71ab95db595653de8547f156b732d840259f15915e40eb7b98e641315a9420',
  'ffb1b29ce2d3abdc65af1d79fac500124dc20adc24f3916f3ad8be2bb8f8a9f4',
];

const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

/** SHA-256 (hex). Yalnız ASCII metin; yerel modül gerektirmediği için OTA ile de çalışır. */
export function sha256(text: string): string {
  const K: number[] = [];
  const h: number[] = [];
  for (let n = 2; K.length < 64; n++) {
    let prime = true;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) prime = false;
    if (!prime) continue;
    const frac = (r: number) => ((r - Math.floor(r)) * 2 ** 32) | 0;
    if (h.length < 8) h.push(frac(Math.sqrt(n)));
    K.push(frac(Math.cbrt(n)));
  }
  const len = text.length;
  const words = new Array<number>((((len + 8) >> 6) + 1) * 16).fill(0);
  for (let i = 0; i <= len; i++) words[i >> 2] |= (i < len ? text.charCodeAt(i) & 0xff : 0x80) << (24 - (i % 4) * 8);
  words[words.length - 1] = len * 8;

  for (let o = 0; o < words.length; o += 16) {
    const w = words.slice(o, o + 16);
    let [a, b, c, d, e, f, g, k] = h;
    for (let i = 0; i < 64; i++) {
      if (i >= 16) {
        const x = w[i - 15];
        const y = w[i - 2];
        w[i] = (w[i - 16] + (rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3)) + w[i - 7] + (rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10))) | 0;
      }
      const t1 = (k + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      [a, b, c, d, e, f, g, k] = [(t1 + t2) | 0, a, b, c, (d + t1) | 0, e, f, g];
    }
    [a, b, c, d, e, f, g, k].forEach((v, i) => (h[i] = (h[i] + v) | 0));
  }
  return h.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

/** E-posta demo adresi ve şifre bilinen demo şifrelerinden biri mi? Kopyalarken gelen boşluk sayılmaz. */
export const isDemoLogin = (login: string, password: string): boolean =>
  login.trim().toLowerCase() === DEMO_EMAIL && DEMO_HASHES.includes(sha256(password.trim()));
