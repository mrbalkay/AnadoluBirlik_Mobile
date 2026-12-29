/** Araç giderleri — toplamlar (saf). Tarihler YYYY-MM-DD. */
import type { ExpenseKind, VehicleExpense } from '../api/types';

export const KINDS: { value: ExpenseKind; label: string }[] = [
  { value: 'fuel', label: 'Yakıt / şarj' },
  { value: 'maintenance', label: 'Bakım ve onarım' },
  { value: 'tire', label: 'Lastik' },
  { value: 'fine', label: 'Trafik cezası' },
  { value: 'parking', label: 'Otopark / geçiş' },
  { value: 'tax', label: 'Vergi / muayene' },
  { value: 'other', label: 'Diğer' },
];

const sum = (l: VehicleExpense[]) => Math.round(l.reduce((t, x) => t + x.amount, 0) * 100) / 100;

/** Son `n` ay, eskiden yeniye: [{month: '2026-12', total}] — gidersiz ay 0 */
export function monthly(list: VehicleExpense[], today: string, n = 6): { month: string; total: number }[] {
  const [y, m] = today.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1));
    const month = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    return { month, total: sum(list.filter((x) => x.date.startsWith(month))) };
  });
}

/** Bu yılın türe göre toplamı, büyükten küçüğe */
export function byKind(list: VehicleExpense[], year: string): { kind: ExpenseKind; label: string; total: number }[] {
  return KINDS.map((k) => ({ kind: k.value, label: k.label, total: sum(list.filter((x) => x.kind === k.value && x.date.startsWith(year))) }))
    .filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total);
}

export const total = (list: VehicleExpense[], prefix: string) => sum(list.filter((x) => x.date.startsWith(prefix)));

/** "1.850,50" · "1850.50" · "1850" → 1850.5; geçersiz → null */
export function parseAmount(v: string): number | null {
  let s = v.replace(/[₺\s]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 && n <= 10_000_000 ? n : null;
}
