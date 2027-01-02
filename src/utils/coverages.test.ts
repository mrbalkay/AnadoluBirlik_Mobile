import demo from '../api/demoCoverages.json';
import type { Coverage, CoverageGuide } from '../api/types';
import { coverageSections, rowsOf } from './coverages';

const all = demo as unknown as Record<string, { coverages: Coverage[]; coverage_guide: CoverageGuide }>;
const tss = all.TSS;

describe('teminat bölümleri', () => {
  it('uzun liste bölümlenir ve hiçbir satır kaybolmaz', () => {
    const s = coverageSections(tss.coverages, tss.coverage_guide)!;
    expect(s[0].key).toBe('yatarak');
    expect(s.flatMap((x) => x.rows)).toHaveLength(tss.coverages.length);
    const odd = [...tss.coverages, { name: 'X', value: '', group: 'yok' }];
    expect(coverageSections(odd, tss.coverage_guide)!.at(-1)).toMatchObject({ title: 'Diğer başlıklar', rows: [{ name: 'X' }] });
  });

  it('kısa liste ve eski CRM düz kalır', () => {
    expect(coverageSections(all.KSK.coverages, all.KSK.coverage_guide)).toBeNull();
    expect(coverageSections(tss.coverages, undefined)).toBeNull();
  });

  it('konu birden çok satıra düşebilir', () => {
    const r = [{ name: 'Araç başına', value: '1', topic: 'm' }, { name: 'Kaza başına', value: '2', topic: 'm' }, { name: 'B', value: '3', topic: null }];
    expect(rowsOf(r, 'm')).toHaveLength(2);
  });

  it('demo: her satırın ve alt başlığın açıklaması var', () => {
    for (const { coverages, coverage_guide: g } of Object.values(all)) {
      for (const c of coverages) expect(g.topics[c.topic!]?.what).toBeTruthy();
      for (const t of Object.values(g.topics)) for (const k of t.children) expect(g.topics[k]).toBeDefined();
    }
  });
});
