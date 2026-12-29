/** Demo kipinde "İyiyim" bildirimi ve araç giderleri — CRM sözleşmesinin aynısı (2026-12-27). */
import { KINDS } from '../utils/expenses';
import type { NewExpense, NewSafetyStatus, ProfileVehicle, SafetyStatus, VehicleExpense } from './types';

function fail(message: string, code: string, status = 422): never {
  throw Object.assign(new Error(message), { status, code });
}
const key = (p: string) => p.replace(/[\s.-]/g, '').toLocaleUpperCase('tr-TR');
const day = (back: number) => {
  const d = new Date(Date.now() - back * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const label = (k: string) => KINDS.find((x) => x.value === k)?.label ?? 'Diğer';

let status: SafetyStatus | null = null;
let seq = 900;
let expenses: VehicleExpense[] | null = null;

const seed = (): VehicleExpense[] =>
  ([
    ['fuel', 1950, 3, 48210], ['parking', 180, 9, null], ['fuel', 1820, 24, 47650], ['maintenance', 6400, 41, 47100],
    ['fuel', 1760, 62, 46500], ['tire', 9800, 88, null], ['fine', 993, 120, null], ['fuel', 1690, 131, 45200],
  ] as const).map(([kind, amount, back, odometer]) => ({ id: ++seq, plate: '34 ABC 123', kind, kind_label: label(kind), amount, date: day(back), odometer, note: null }));

export function demoSafety(method: string, path: string, params: URLSearchParams, b: Record<string, unknown>, vehicles: ProfileVehicle[]): unknown {
  if (path === 'safety-status') {
    if (method === 'GET') return status;
    const n = b as unknown as NewSafetyStatus;
    if (n.status !== 'ok' && n.status !== 'help') fail('Geçersiz durum.', 'invalid_status');
    status = { id: status?.status === n.status ? status.id : ++seq, status: n.status, sent_at: new Date().toISOString(), handled_at: null };
    return status;
  }
  if (!path.startsWith('vehicles/expenses')) return undefined;
  expenses ??= seed();
  if (path === 'vehicles/expenses' && method === 'GET') {
    const k = key(params.get('plate') ?? '');
    return expenses.filter((x) => key(x.plate) === k).sort((x, y) => y.date.localeCompare(x.date) || y.id - x.id);
  }
  if (path === 'vehicles/expenses' && method === 'POST') {
    const n = b as unknown as NewExpense;
    const v = vehicles.find((x) => key(x.plate) === key(String(n.plate ?? '')));
    if (!v) fail('Bu plaka kayıtlı araçlarınız arasında yok.', 'unknown_plate');
    if (!KINDS.some((k) => k.value === n.kind)) fail('Gider türünü seçin.', 'invalid_kind');
    if (!(typeof n.amount === 'number' && n.amount > 0)) fail('Tutarı kontrol edin.', 'invalid_amount');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(n.date) || n.date > day(0)) fail('Tarih bugünden sonra ya da 5 yıldan eski olamaz.', 'invalid_date');
    const x: VehicleExpense = { id: ++seq, plate: v.plate, kind: n.kind, kind_label: label(n.kind), amount: n.amount, date: n.date, odometer: n.odometer ?? null, note: n.note ?? null };
    expenses = [x, ...expenses];
    return x;
  }
  const m = /^vehicles\/expenses\/(\d+)$/.exec(path);
  if (m && method === 'DELETE') {
    if (!expenses.some((x) => x.id === Number(m[1]))) fail('Gider kaydı bulunamadı.', 'not_found', 404);
    expenses = expenses.filter((x) => x.id !== Number(m[1]));
    return null;
  }
  return undefined;
}
