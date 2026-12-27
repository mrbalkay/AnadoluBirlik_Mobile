/** "İyiyim" ekranının saf kuralları: numara temizleme, SMS metni ve bağlantısı. */
export type SafeContact = { id: string; name: string; phone: string };
export type SafeStatus = 'ok' | 'help';

export const MAX_CONTACTS = 10;

/** "0532 111 22 33" → "+905321112233"; yabancı numara + ile yazılmalı; geçersiz → null */
export function cleanPhone(v: string): string | null {
  const plus = v.trim().startsWith('+') || v.trim().startsWith('00');
  let d = v.replace(/\D/g, '');
  if (v.trim().startsWith('00')) d = d.slice(2);
  if (plus) return d.length >= 8 && d.length <= 15 ? `+${d}` : null;
  if (d.length === 12 && d.startsWith('90')) return `+${d}`;
  if (d.startsWith('0')) d = d.slice(1);
  return /^[2-5]\d{9}$/.test(d) ? `+90${d}` : null;
}

/** "+905321112233" → "0532 111 22 33" */
export function prettyPhone(p: string): string {
  const m = /^\+90(\d{3})(\d{3})(\d{2})(\d{2})$/.exec(p);
  return m ? `0${m[1]} ${m[2]} ${m[3]} ${m[4]}` : p;
}

export function safeMessage(status: SafeStatus, link: string | null): string {
  const first = status === 'ok' ? 'İyiyim, merak etmeyin.' : 'Yardıma ihtiyacım var.';
  return `${first}${link ? ` Konumum: ${link}` : status === 'help' ? ' Konumum alınamadı, beni arayın.' : ''}`;
}

/**
 * SMS penceresini hazır metinle açan bağlantı. Göndermeye telefonun Mesajlar uygulamasında
 * basılır; sistem uygulamaların kendiliğinden SMS atmasına izin vermez.
 * iPhone'da çok alıcı `addresses=` ile, Android'de virgülle verilir.
 */
export function smsUrl(os: string, phones: string[], body: string): string {
  const text = encodeURIComponent(body);
  if (os === 'ios') {
    if (phones.length > 1) return `sms:/open?addresses=${phones.map(encodeURIComponent).join(',')}&body=${text}`;
    return `sms:${phones[0] ?? ''}&body=${text}`;
  }
  return `sms:${phones.join(',')}?body=${text}`;
}
