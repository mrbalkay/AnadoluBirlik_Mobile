/**
 * Kaza asistanı — saf kurallar: adımlar, çekilecek kareler, taslak, eksik listesi ve temsilciye iletilecek bildirim.
 * Sihirbaz müşteriyi SİGORTA ŞİRKETİNİ aramaya götürür: hasar ihbarı şirkete yapılır, acenteye değil.
 * Taslak telefonda durur (utils/localStore); temsilciye iletmek isteğe bağlıdır.
 */
import type { LocalFile, NewClaim } from '../api/types';

export type StepId = 'start' | 'safety' | 'photos' | 'report' | 'other' | 'car' | 'call';

export type ShotId = 'scene' | 'mine' | 'mine_damage' | 'other' | 'other_damage' | 'road' | 'license' | 'registration' | 'policy' | 'report' | 'extra';

/** Karenin çekildiği adım: olay yeri, karşı tarafın belgeleri ya da tutanak */
export type Shot = { id: ShotId; step: 'photos' | 'other' | 'report'; label: string; hint: string; other?: boolean };

export const SHOTS: Shot[] = [
  { id: 'scene', step: 'photos', label: 'Kaza yeri, geniş açı', hint: 'Uzaktan; araçlar, yol ve tabelalar aynı karede' },
  { id: 'road', step: 'photos', label: 'Yol ve çevre', hint: 'Şerit, trafik ışığı, fren izi' },
  { id: 'mine', step: 'photos', label: 'Aracım ve plakam', hint: 'Plaka okunur olsun' },
  { id: 'mine_damage', step: 'photos', label: 'Aracımdaki hasar', hint: 'Yakından, iyi ışıkta' },
  { id: 'other', step: 'photos', label: 'Karşı araç ve plakası', hint: 'Plaka okunur olsun', other: true },
  { id: 'other_damage', step: 'photos', label: 'Karşı araçtaki hasar', hint: 'Yakından', other: true },
  { id: 'registration', step: 'other', label: 'Karşı aracın ruhsatı', hint: 'Plaka ve sahibi görünsün', other: true },
  { id: 'license', step: 'other', label: 'Karşı sürücünün ehliyeti', hint: 'Ön yüz', other: true },
  { id: 'policy', step: 'other', label: 'Karşı aracın trafik sigortası', hint: 'Şirket ve poliçe numarası', other: true },
  { id: 'report', step: 'report', label: 'Tutanağın fotoğrafı', hint: 'Bütün sayfa okunur olsun' },
];
export const MAX_SHOTS = 10;

export type DraftShot = { shot: ShotId; file: string; name: string; mime: string; docId?: number };
export type InsurerCall = { policy_id: number; company: string; time: string };

export type AccidentDraft = {
  v: 2;
  started_at: string;
  at: StepId;
  /** null: henüz yanıtlanmadı */
  injured: boolean | null;
  has_other: boolean | null;
  drivable: boolean | null;
  /** Birden çok aracı olan müşteride kazaya karışan plaka */
  plate: string | null;
  /** İşaretlenen yapılacaklar */
  done: string[];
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
  /** Sigorta şirketine buradan başlatılan aramalar */
  calls: InsurerCall[];
  /** Şirketin telefonda verdiği hasar dosya numarası */
  file_no: string;
  /** Temsilciye iletilmek istendi ama gönderilemedi */
  waiting: boolean;
};

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const clock = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function newDraft(now = new Date()): AccidentDraft {
  return {
    v: 2, started_at: now.toISOString(), at: 'start', injured: null, has_other: null, drivable: null, plate: null, done: [], date: isoDay(now), time: clock(now),
    place: '', lat: null, lng: null, shots: [], other: { plate: '', name: '', phone: '', insurer: '', policy_no: '' },
    report: null, story: '', policy_id: null, calls: [], file_no: '', waiting: false,
  };
}

/**
 * Telefondaki kaydı açar. Eski sürümün kaydında sorular "Hayır / Evet" varsayılanıyla geliyordu:
 * yanıt sayılmaz, yeniden sorulur; fotoğraf ve yazılanlar korunur.
 */
export function openDraft(raw: unknown, now = new Date()): AccidentDraft {
  const base = newDraft(now);
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<AccidentDraft>;
  if (r.v === 2) return { ...base, ...r };
  return { ...base, ...r, v: 2, at: 'start', injured: r.waiting ? (r.injured ?? null) : null, has_other: r.waiting ? (r.has_other ?? null) : null };
}

/** Başka araç yoksa "karşı taraf" adımı hiç gösterilmez */
export const stepsFor = (d: Pick<AccidentDraft, 'has_other'>): StepId[] => ['start', 'safety', 'photos', 'report', ...(d.has_other ? (['other'] as const) : []), 'car', 'call'];
export const answered = (d: Pick<AccidentDraft, 'injured' | 'has_other'>) => d.injured !== null && d.has_other !== null;
/** Anlaşmalı tutanak yalnız iki taraflı ve yaralanmasız kazada düzenlenir */
export const canAgree = (d: Pick<AccidentDraft, 'injured' | 'has_other'>) => d.has_other === true && d.injured === false;

/** Yanıt değişince geçersiz kalan tutanak seçimini de düzeltir */
export function answer(d: AccidentDraft, p: Partial<Pick<AccidentDraft, 'injured' | 'has_other'>>): AccidentDraft {
  const next = { ...d, ...p };
  return next.report === 'agreed' && !canAgree(next) ? { ...next, report: null } : next;
}

export const shotsFor = (d: Pick<AccidentDraft, 'has_other'>, step?: Shot['step']) => SHOTS.filter((s) => (d.has_other || !s.other) && (!step || s.step === step));
export const shotLabel = (id: ShotId) => SHOTS.find((s) => s.id === id)?.label ?? 'Ek fotoğraf';
export const upperPlate = (p: string) => p.trim().toLocaleUpperCase('tr-TR').replace(/\s+/g, ' ');

/** Dosyayı yavaşlatan ama hiçbir şeyi engellemeyen eksikler */
export function missing(d: AccidentDraft): string[] {
  const has = (id: ShotId) => d.shots.some((s) => s.shot === id);
  const m: string[] = [];
  if (!has('scene') && !has('mine')) m.push('Kaza yerinin fotoğrafı');
  if (!has('mine_damage')) m.push('Aracınızdaki hasarın fotoğrafı');
  if (d.has_other && !d.other.plate.trim()) m.push('Karşı aracın plakası');
  if (d.has_other && !d.other.insurer.trim() && !has('policy')) m.push('Karşı tarafın sigorta bilgisi');
  if (!d.report) m.push('Tutanak türü');
  if (d.report === 'agreed' && !has('report')) m.push('Tutanağın fotoğrafı');
  return m;
}

/** Temsilciye iletmeyi engelleyen eksik; yoksa null */
export function blocker(d: AccidentDraft, today = isoDay(new Date())): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date) || d.date > today) return 'Kaza tarihini kontrol edin.';
  if (d.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(d.time)) return 'Saati SS:DD biçiminde girin.';
  if (!d.place.trim() && d.lat === null) return 'Kaza yerini yazın ya da konumunuzu ekleyin.';
  if (!d.policy_id) return 'Yürürlükte kasko ya da trafik poliçeniz bulunamadı.';
  return null;
}

/** Temsilcinin CRM'de okuyacağı metin: anlatım, şirkete ihbar durumu, karşı taraf */
export function describe(d: AccidentDraft): string {
  const o = d.other;
  const lines = [d.story.trim() || 'Kaza asistanıyla bildirildi.'];
  const calls = [...new Map(d.calls.map((c) => [c.company, c])).values()];
  lines.push(calls.length ? `Sigorta şirketine ihbar: müşteri uygulamadan ${calls.map((c) => `${c.company} hattını aradı (${c.time})`).join(', ')}` : 'Sigorta şirketine ihbar: uygulamadan arama yapılmadı');
  if (d.file_no.trim()) lines.push(`Şirketin hasar dosya no: ${d.file_no.trim()}`);
  if (d.drivable !== null) lines.push(d.drivable ? 'Araç yürüyor' : 'Araç yürümüyor, çekici gerekiyor');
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
    injured: d.injured === true,
    other_party: d.has_other === true,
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
