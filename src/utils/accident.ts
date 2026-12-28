/**
 * Kaza asistanı — saf kurallar: adımlar ve telefondaki kayıt.
 * Asistan yalnız YÖNLENDİRİR: CRM'e hasar kaydı ve fotoğraf göndermez. Hasar ihbarı poliçenin
 * sigorta şirketine yapılır; kaza tutanağı telefonda PDF olur (utils/crashReport*).
 */
import { newForm, type CrashForm } from './crashReport';

export type StepId = 'start' | 'safety' | 'photos' | 'report' | 'other' | 'car' | 'call';
export type InsurerCall = { policy_id: number; company: string; time: string };

export type AccidentDraft = {
  v: 3;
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
  /** Sigorta şirketine buradan başlatılan aramalar */
  calls: InsurerCall[];
  form: CrashForm;
  /** 27–28.12.2026 sürümünde uygulama içinde çekilen fotoğrafların dosya adları */
  old_photos: string[];
};

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const clock = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const upperPlate = (p: string) => p.trim().toLocaleUpperCase('tr-TR').replace(/\s+/g, ' ');

export function newDraft(now = new Date()): AccidentDraft {
  return {
    v: 3, started_at: now.toISOString(), at: 'start', injured: null, has_other: null, drivable: null, plate: null, done: [], date: isoDay(now), time: clock(now),
    place: '', lat: null, lng: null, calls: [], form: newForm(), old_photos: [],
  };
}

/** v1 (27.12) ve v2 (28.12) kayıtları: karşı taraf, anlatım ve fotoğraflar buradan taşınır */
type OldDraft = Partial<Omit<AccidentDraft, 'v' | 'form'>> & { v?: number; shots?: { file: string }[]; other?: Partial<Record<'plate' | 'name' | 'phone' | 'insurer' | 'policy_no', string>>; story?: string };

export function openDraft(raw: unknown, now = new Date()): AccidentDraft {
  const base = newDraft(now);
  if (!raw || typeof raw !== 'object') return base;
  if ((raw as { v?: number }).v === 3) return { ...base, ...(raw as Partial<AccidentDraft>) };
  const r = raw as OldDraft;
  // v1'de sorular "Hayır / Evet" varsayılanıyla geliyordu: yanıt sayılmaz, yeniden sorulur
  const known = r.v === 2;
  const b = Object.fromEntries(Object.entries(r.other ?? {}).filter(([, v]) => v?.trim()));
  return {
    ...base,
    started_at: r.started_at ?? base.started_at,
    at: known ? (r.at ?? 'start') : 'start',
    injured: known ? (r.injured ?? null) : null,
    has_other: known ? (r.has_other ?? null) : null,
    drivable: r.drivable ?? null,
    plate: r.plate ?? null,
    done: r.done ?? [],
    date: r.date || base.date,
    time: r.time || base.time,
    place: r.place ?? '',
    lat: r.lat ?? null,
    lng: r.lng ?? null,
    calls: r.calls ?? [],
    form: { ...base.form, a: r.story?.trim() ? { view: r.story } : {}, b },
    old_photos: (r.shots ?? []).map((s) => s.file),
  };
}

/** Başka araç yoksa "karşı taraf" adımı hiç gösterilmez */
export const stepsFor = (d: Pick<AccidentDraft, 'has_other'>): StepId[] => ['start', 'safety', 'photos', 'report', ...(d.has_other ? (['other'] as const) : []), 'car', 'call'];
export const answered = (d: Pick<AccidentDraft, 'injured' | 'has_other'>) => d.injured !== null && d.has_other !== null;
/** Anlaşmalı tutanak yalnız iki taraflı ve yaralanmasız kazada düzenlenir */
export const canAgree = (d: Pick<AccidentDraft, 'injured' | 'has_other'>) => d.has_other === true && d.injured === false;
