/**
 * Kaza asistanı — saf kurallar: çekilecek kareler, taslak, eksik listesi ve hasar bildirimine çevirme.
 * Taslak telefonda durur (utils/localStore); internet gelince tek hasar dosyası olarak gönderilir.
 */
import type { LocalFile, NewClaim } from '../api/types';

export type ShotId = 'scene' | 'mine' | 'mine_damage' | 'other' | 'other_damage' | 'road' | 'license' | 'registration' | 'policy' | 'report' | 'extra';

export type Shot = { id: ShotId; label: string; hint: string; other?: boolean };

export const SHOTS: Shot[] = [
  { id: 'scene', label: 'Kazanın geneli', hint: 'Araçları oynatmadan, uzaktan; ikisi de görünsün' },
  { id: 'mine', label: 'Aracım ve plakam', hint: 'Plaka okunur olsun' },
  { id: 'mine_damage', label: 'Aracımdaki hasar', hint: 'Yakından, iyi ışıkta' },
  { id: 'other', label: 'Karşı araç ve plakası', hint: 'Plaka okunur olsun', other: true },
  { id: 'other_damage', label: 'Karşı araçtaki hasar', hint: 'Yakından', other: true },
  { id: 'road', label: 'Yol ve çevre', hint: 'Şerit, tabela, fren izi' },
  { id: 'license', label: 'Karşı sürücünün ehliyeti', hint: 'Ön yüz', other: true },
  { id: 'registration', label: 'Karşı aracın ruhsatı', hint: 'Plaka ve sahibi görünsün', other: true },
  { id: 'policy', label: 'Karşı aracın trafik poliçesi', hint: 'Şirket ve poliçe numarası', other: true },
  { id: 'report', label: 'İmzalı tutanak', hint: 'Bütün kutular görünsün' },
];
export const MAX_SHOTS = 10;

export type DraftShot = { shot: ShotId; file: string; name: string; mime: string; docId?: number };

export type AccidentDraft = {
  started_at: string;
  step: number;
  injured: boolean;
  has_other: boolean;
  date: string;
  time: string;
  place: string;
  lat: number | null;
  lng: number | null;
  shots: DraftShot[];
  other: { plate: string; name: string; phone: string; insurer: string; policy_no: string };
  report: 'agreed' | 'police' | 'none' | null;
  story: string;
  policy_id: number | null;
  /** Gönder'e basıldı ama gönderilemedi */
  waiting: boolean;
};

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function newDraft(now = new Date()): AccidentDraft {
  return {
    started_at: now.toISOString(), step: 0, injured: false, has_other: true, date: isoDay(now), time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    place: '', lat: null, lng: null, shots: [], other: { plate: '', name: '', phone: '', insurer: '', policy_no: '' },
    report: null, story: '', policy_id: null, waiting: false,
  };
}

export const shotsFor = (d: Pick<AccidentDraft, 'has_other'>) => SHOTS.filter((s) => d.has_other || !s.other);
export const shotLabel = (id: ShotId) => SHOTS.find((s) => s.id === id)?.label ?? 'Ek fotoğraf';
export const upperPlate = (p: string) => p.trim().toLocaleUpperCase('tr-TR').replace(/\s+/g, ' ');

/** Göndermeyi engellemeyen ama dosyayı yavaşlatan eksikler */
export function missing(d: AccidentDraft): string[] {
  const has = (id: ShotId) => d.shots.some((s) => s.shot === id);
  const m: string[] = [];
  if (!has('scene') && !has('mine')) m.push('Kaza fotoğrafı');
  if (!has('mine_damage')) m.push('Aracınızdaki hasarın fotoğrafı');
  if (d.has_other && !d.other.plate.trim()) m.push('Karşı aracın plakası');
  if (d.has_other && !d.other.insurer.trim() && !has('policy')) m.push('Karşı tarafın sigorta bilgisi');
  if (!d.report) m.push('Tutanak türü');
  if (d.report === 'agreed' && !has('report')) m.push('Tutanağın fotoğrafı');
  return m;
}

/** Göndermeyi engelleyen eksik; yoksa null */
export function blocker(d: AccidentDraft, today = isoDay(new Date())): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date) || d.date > today) return 'Kaza tarihini kontrol edin.';
  if (d.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(d.time)) return 'Saati SS:DD biçiminde girin.';
  if (!d.place.trim() && d.lat === null) return 'Kaza yerini yazın ya da konumunuzu ekleyin.';
  if (!d.policy_id) return 'Hangi poliçeniz için bildirildiğini seçin.';
  return null;
}

/** Temsilcinin CRM'de okuyacağı metin: anlatım + karşı taraf bilgileri */
export function describe(d: AccidentDraft): string {
  const o = d.other;
  const lines = [d.story.trim() || 'Kaza asistanıyla bildirildi.'];
  if (d.has_other) {
    const who = [o.name.trim(), o.phone.trim()].filter(Boolean).join(' · ');
    if (who) lines.push(`Karşı sürücü: ${who}`);
    const ins = [o.insurer.trim(), o.policy_no.trim() ? `poliçe no ${o.policy_no.trim()}` : ''].filter(Boolean).join(' · ');
    if (ins) lines.push(`Karşı tarafın sigortası: ${ins}`);
  }
  const m = missing(d);
  if (m.length) lines.push(`Müşterinin eklemediği: ${m.join(', ')}`);
  return lines.join('\n');
}

export function toClaim(d: AccidentDraft): NewClaim {
  return {
    policy_id: d.policy_id ?? 0,
    type: 'accident',
    incident_date: d.date,
    incident_time: d.time || undefined,
    location: d.place.trim(),
    ...(d.lat !== null && d.lng !== null ? { lat: d.lat, lng: d.lng } : {}),
    description: describe(d),
    injured: d.injured,
    other_party: d.has_other,
    ...(d.has_other && d.other.plate.trim() ? { other_plate: upperPlate(d.other.plate) } : {}),
    ...(d.report ? { report_type: d.report } : {}),
    document_ids: d.shots.map((s) => s.docId).filter((x): x is number => typeof x === 'number'),
  };
}

export type Uploader = (f: LocalFile, title: string) => Promise<number>;

/**
 * Henüz yüklenmemiş kareleri sırayla yükler; her başarıdan sonra taslağı kaydettirir.
 * Bağlantı yarıda koparsa yeniden denemede yüklenenler atlanır.
 */
export async function uploadShots(d: AccidentDraft, uri: (file: string) => string, upload: Uploader, onSaved: (d: AccidentDraft) => void): Promise<AccidentDraft> {
  let cur = d;
  for (let i = 0; i < cur.shots.length; i++) {
    const s = cur.shots[i];
    if (s.docId) continue;
    const docId = await upload({ uri: uri(s.file), name: s.name, mime: s.mime }, `Kaza: ${shotLabel(s.shot)}`);
    cur = { ...cur, shots: cur.shots.map((x, j) => (j === i ? { ...x, docId } : x)) };
    onSaved(cur);
  }
  return cur;
}
