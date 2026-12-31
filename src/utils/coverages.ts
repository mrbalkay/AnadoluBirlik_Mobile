/** Teminat listesinin bölümlenmesi (bkz. components/Coverages). */
import type { Coverage, CoverageGuide } from '../api/types';

export type CoverageSection = { key: string; title: string; text: string; rows: Coverage[] };

/** Uzun listede açılır bölümler; kısa ya da tek bölümlü listede null (düz liste) */
export function coverageSections(rows: Coverage[], guide?: CoverageGuide | null): CoverageSection[] | null {
  if (!guide || rows.length < 7 || guide.groups.length < 2) return null;
  const known = new Set(guide.groups.map((g) => g.key));
  const out = guide.groups.map((g) => ({ ...g, rows: rows.filter((r) => r.group === g.key) })).filter((s) => s.rows.length);
  // Bölümü bilinmeyen satır kaybolmasın
  const rest = rows.filter((r) => !known.has(r.group ?? ''));
  return rest.length ? [...out, { key: '_', title: 'Diğer başlıklar', text: '', rows: rest }] : out;
}

/** Poliçede bu konuya düşen satırlar ("Maddi araç başına" ve "kaza başına" aynı konudur) */
export const rowsOf = (rows: Coverage[], topic: string) => rows.filter((r) => r.topic === topic);
