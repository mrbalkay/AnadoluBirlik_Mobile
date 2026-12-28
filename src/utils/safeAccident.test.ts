import type { PolicyDetail, PolicySummary, VehicleExpense } from '../api/types';
import { canAgree, newDraft, openDraft, stepsFor, type AccidentDraft } from './accident';
import { newForm, toggleCause, withDefaults } from './crashReport';
import { crashReportPdf } from './crashReportPdf';
import { buildLines, mergeLines, platesOf, uniqueLines } from './insurerLines';
import { byKind, monthly, parseAmount, total } from './expenses';
import { cleanPhone, prettyPhone, safeMessage, smsUrl } from './safe';

describe('İyiyim', () => {
  it('numara', () => {
    for (const v of ['0532 111 22 33', '532 111 22 33', '+90 532 111 22 33', '90 5321112233', '00905321112233']) expect(cleanPhone(v)).toBe('+905321112233');
    expect(cleanPhone('+49 151 12345678')).toBe('+4915112345678');
    for (const v of ['', '123', '0132 111 22 33', '0532 111 22 3', '+12']) expect(cleanPhone(v)).toBeNull();
    expect(prettyPhone('+905321112233')).toBe('0532 111 22 33');
  });
  it('SMS bağlantısı', () => {
    expect(smsUrl('ios', ['+901', '+902'], 'a b')).toBe('sms:/open?addresses=%2B901,%2B902&body=a%20b');
    expect(smsUrl('ios', ['+901'], 'x')).toBe('sms:+901&body=x');
    expect(smsUrl('android', ['+901', '+902'], 'x')).toBe('sms:+901,+902?body=x');
    expect(smsUrl('android', [], 'x')).toBe('sms:?body=x');
  });
  it('metin', () => {
    expect(safeMessage('ok', 'L')).toBe('İyiyim, merak etmeyin. Konumum: L');
    expect(safeMessage('ok', null)).toBe('İyiyim, merak etmeyin.');
    expect(safeMessage('help', null)).toContain('beni arayın');
  });
});

describe('Kaza asistanı', () => {
  const base = newDraft(new Date(2026, 11, 27, 9, 5));
  const full: AccidentDraft = { ...base, injured: false, has_other: true, place: 'Kadıköy', form: { ...newForm(), b: { name: 'İbrahim Çağ', plate: ' 06  xyz 1 ' } } };
  it('adımlar ve tutanak yanıtlara göre değişir', () => {
    expect([base.date, base.time]).toEqual(['2026-12-27', '09:05']);
    expect(stepsFor({ has_other: true })).toContain('other');
    expect(stepsFor({ has_other: false })).not.toContain('other');
    expect([canAgree(base), canAgree(full), canAgree({ injured: true, has_other: true }), canAgree({ injured: false, has_other: false })]).toEqual([false, true, false, false]);
  });
  it('eski sürümlerin kaydı: karşı taraf, anlatım ve fotoğraf adları taşınır', () => {
    const eski = { step: 3, injured: false, has_other: true, place: 'Moda', story: 'Arkadan çarptı', shots: [{ file: 'a.jpg' }, { file: 'b.jpg' }], other: { plate: '06 X 1', name: '', phone: '', insurer: 'Örnek', policy_no: '' }, waiting: false };
    const d = openDraft(eski);
    expect([d.v, d.at, d.injured, d.has_other, d.place, d.old_photos]).toEqual([3, 'start', null, null, 'Moda', ['a.jpg', 'b.jpg']]);
    expect([d.form.a, d.form.b]).toEqual([{ view: 'Arkadan çarptı' }, { plate: '06 X 1', insurer: 'Örnek' }]);
    const iki = openDraft({ ...eski, v: 2, at: 'call', story: '' });
    expect([iki.at, iki.has_other, iki.form.a]).toEqual(['call', true, {}]);
    expect(openDraft({ ...full, at: 'car' })).toEqual({ ...full, at: 'car' });
    expect([openDraft(null).at, openDraft('bozuk').old_photos]).toEqual(['start', []]);
  });
  it('kayıtlı bilgi yazılanı ezmez; bilerek silinen alan boş kalır', () => {
    expect(withDefaults({ name: 'Ali', phone: '' }, { name: 'Veli', phone: '0532', plate: '34 A 1' })).toEqual({ name: 'Ali', phone: '', plate: '34 A 1' });
    const f = toggleCause(toggleCause(newForm(), 'b', 6), 'b', 0);
    expect(f.causes).toEqual({ a: [], b: [0, 6] });
    expect(toggleCause(f, 'b', 6).causes.b).toEqual([0]);
  });
  it('şirket hatları: kasko önce, numara internetsiz kayıttan', () => {
    const p = (id: number, type_code: string, subject = '34 A 1') => ({ id, type_code, type: type_code, policy_number: `P${id}`, company: 'X', subject }) as PolicySummary;
    const det = { id: 2, insurer: { name: 'Kasko A.Ş.', call_center: '444 1 999' }, providers: { hospitals: null, services: null } } as unknown as PolicyDetail;
    const l = buildLines([p(1, 'TRF'), p(2, 'KSK'), p(3, 'KNT')], [undefined, det], []);
    expect(l.map((x) => [x.policy_id, x.company, x.phone])).toEqual([[2, 'Kasko A.Ş.', '444 1 999'], [1, 'X', null]]);
    expect(buildLines([p(2, 'KSK')], [undefined], l)[0].phone).toBe('444 1 999');
    expect(buildLines([p(2, 'KSK')], [{ ...det, insurer: null }], l)[0].phone).toBeNull();
    expect(platesOf(buildLines([p(1, 'TRF'), p(2, 'KSK'), p(4, 'KSK', '06 B 2')], [], []))).toEqual(['34 A 1', '06 B 2']);
    const tek = mergeLines([l[0], { ...l[0], policy_id: 5, type: 'TRF', policy_number: 'P5' }, l[1]]);
    expect(tek.map((x) => [x.policy_id, x.type, x.policy_number])).toEqual([[2, 'KSK ve TRF', 'P2\nP5'], [1, 'TRF', 'P1']]);
    expect(uniqueLines([...l, { ...l[0], policy_id: 9 }]).map((x) => x.policy_id)).toEqual([2]);
  });
  it('tutanak PDF: düz ASCII, xref doğru, tek sayfa', () => {
    const long = 'çok uzun '.repeat(120);
    for (const d of [full, { ...full, has_other: false }, { ...full, injured: true }]) {
      const pdf = crashReportPdf(d, { name: 'Ğüşıöç 😀 Ж', address: long, insurer: long, view: long, zone: 'rear' });
      expect(/^[\x0a\x20-\x7e]*$/.test(pdf)).toBe(true);
      const at = Number(/startxref\n(\d+)/.exec(pdf)?.[1]);
      const rows = pdf.slice(at).split('\n').slice(3).filter((l) => l.endsWith(' n '));
      expect(rows.length).toBeGreaterThan(14);
      rows.forEach((l, i) => expect(pdf.startsWith(`${i + 1} 0 obj`, Number(l.slice(0, 10)))).toBe(true));
      expect(pdf).toContain('/Count 1');
      // Hiçbir yazı sayfanın dışına taşmaz
      for (const [, x, y] of pdf.matchAll(/rg (-?[\d.]+) (-?[\d.]+) Td/g)) {
        expect(Number(x)).toBeGreaterThanOrEqual(28);
        expect(Number(y)).toBeGreaterThan(14);
      }
    }
  });
});

describe('Giderler', () => {
  const e = (date: string, amount: number, kind: VehicleExpense['kind'] = 'fuel'): VehicleExpense => ({ id: 1, plate: 'x', kind, kind_label: '', amount, date, odometer: null, note: null });
  const l = [e('2026-12-01', 100.1), e('2026-12-20', 200.2, 'fine'), e('2026-11-02', 50), e('2025-12-31', 999)];
  it('aylık, yıl sınırını geçer', () => {
    expect(monthly(l, '2026-12-27', 2)).toEqual([{ month: '2026-11', total: 50 }, { month: '2026-12', total: 300.3 }]);
    expect(monthly([], '2026-02-01', 3).map((x) => x.month)).toEqual(['2025-12', '2026-01', '2026-02']);
  });
  it('türe göre', () => {
    expect(byKind(l, '2026').map((x) => [x.kind, x.total])).toEqual([['fine', 200.2], ['fuel', 150.1]]);
    expect(total(l, '2026')).toBe(350.3);
  });
  it('tutar', () => {
    expect([parseAmount('1.850,50'), parseAmount('1850.5'), parseAmount('1.850'), parseAmount('₺ 90'), parseAmount('0'), parseAmount('abc'), parseAmount('1,2,3')]).toEqual([1850.5, 1850.5, 1850, 90, null, null, null]);
  });
});
