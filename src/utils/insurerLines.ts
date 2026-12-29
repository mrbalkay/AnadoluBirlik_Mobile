/** Araç poliçelerinin sigorta şirketi hatları — saf kurallar (kanca: useInsurerLines). */
import type { PolicyDetail, PolicySummary, ProviderAccess } from '../api/types';

export type InsurerLine = {
  policy_id: number;
  policy_number: string;
  type: string;
  type_code: string;
  plate: string;
  company: string;
  phone: string | null;
  /** GG.AA.YYYY - GG.AA.YYYY; eski kayıtlarda yok */
  dates?: string;
  services: ProviderAccess | null;
};

export const MOTOR = ['KSK', 'TRF'];
export const isKasko = (l: InsurerLine) => l.type_code === 'KSK';

/** Kasko önce gelir. Detayı alınamayan poliçenin numarası telefondaki kayıttan tamamlanır. */
export function buildLines(policies: PolicySummary[], details: (PolicyDetail | undefined)[], saved: InsurerLine[]): InsurerLine[] {
  return policies
    .filter((p) => MOTOR.includes(p.type_code))
    .map((p) => {
      const d = details.find((x) => x?.id === p.id);
      const old = saved.find((x) => x.policy_id === p.id);
      return {
        policy_id: p.id,
        policy_number: p.policy_number,
        type: p.type,
        type_code: p.type_code,
        plate: p.subject,
        dates: [p.start_date, p.end_date].map((x) => (x ?? '').split('-').reverse().join('.')).join(' - '),
        company: d?.insurer?.name ?? old?.company ?? p.company,
        phone: d ? (d.insurer?.call_center ?? null) : (old?.phone ?? null),
        services: d ? (d.providers?.services ?? null) : (old?.services ?? null),
      };
    })
    .sort((a, b) => Number(isKasko(b)) - Number(isKasko(a)));
}

export const platesOf = (lines: InsurerLine[]) => [...new Set(lines.map((l) => l.plate).filter(Boolean))];

/** Aynı aracın aynı şirketteki kasko ve trafik poliçeleri tek kartta: aynı numara iki kez çıkmasın */
export function mergeLines(lines: InsurerLine[]): InsurerLine[] {
  const out: InsurerLine[] = [];
  for (const l of lines) {
    const i = out.findIndex((x) => x.company === l.company && x.phone === l.phone && x.plate === l.plate);
    if (i < 0) out.push(l);
    else out[i] = { ...out[i], type: `${out[i].type} ve ${l.type}`, policy_number: `${out[i].policy_number}\n${l.policy_number}` };
  }
  return out;
}

/** Aynı şirketin hattı bir kez (Acil durum ekranı) */
export const uniqueLines = (lines: InsurerLine[]) => lines.filter((l, i) => l.phone && lines.findIndex((x) => x.company === l.company && x.phone) === i);
