/**
 * Demo kipinde hatırlatmalar — CRM'deki kuralların aynısı
 * (docs/superpowers/specs/2026-12-26-asama1-uyarilar-hatirlatmalar.md).
 */
import { estimateInspection } from '../utils/inspection';
import type { Installment, PolicySummary, Profile, Reminder } from './types';

const DAY = 86_400_000;
const today = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
};
const iso = (d: Date) => d.toISOString().slice(0, 10);
const daysLeft = (date: string) => Math.round((Date.parse(`${date}T00:00:00Z`) - today().getTime()) / DAY);

/** Bu yıl ya da gelecek yıl, ay/gün için ilk gelecek tarih */
function next(month: number, day: number): string {
  const t = today();
  let d = new Date(Date.UTC(t.getUTCFullYear(), month - 1, day));
  if (d < t) d = new Date(Date.UTC(t.getUTCFullYear() + 1, month - 1, day));
  return iso(d);
}

export function demoReminders(p: Profile, policies: PolicySummary[], installments: Installment[]): Reminder[] {
  const out: Reminder[] = [];
  const add = (r: Omit<Reminder, 'days_left'>) => {
    const dl = daysLeft(r.date);
    if (dl >= 0 && dl <= 180) out.push({ ...r, days_left: dl });
  };

  for (const x of policies) {
    if ((x.status === 'active' || x.status === 'expiring') && daysLeft(x.end_date) <= 60) {
      add({ id: `policy-${x.id}`, kind: 'policy_expiry', title: `${x.type} poliçeniz bitiyor`, subtitle: x.subject, date: x.end_date, estimated: false, action: { screen: 'policy', id: x.id } });
    }
  }
  for (const i of installments) {
    if (i.status !== 'paid' && daysLeft(i.due_date) <= 30) {
      add({ id: `inst-${i.id}`, kind: 'installment', title: `${i.label} taksiti`, subtitle: `${i.amount.toLocaleString('tr-TR')} ₺`, date: i.due_date, estimated: false, action: { screen: 'payments', id: null } });
    }
  }
  const dates = p.dates;
  // Satılan araç için muayene / MTV / lastik hatırlatması yok
  const vehicles = p.vehicles.filter((v) => !v.sold_at);
  for (const v of vehicles) {
    const known = dates?.inspections.find((x) => x.plate.replace(/\s/g, '') === v.plate.replace(/\s/g, ''));
    const year = Number(v.model_year);
    const date = known?.date ?? (year > 1950 ? estimateInspection(year) : null);
    if (date) add({ id: `insp-${v.plate}`, kind: 'inspection', title: `${v.plate} muayenesi`, subtitle: known ? v.brand_model : 'Tahmini tarih · gerçek tarihi girin', date, estimated: !known, action: { screen: 'vehicles', id: null } });
  }
  if (vehicles.length) {
    const jan = next(1, 31);
    const jul = next(7, 31);
    const mtv = jan < jul ? jan : jul;
    add({ id: `mtv-${mtv}`, kind: 'mtv', title: 'MTV taksit son günü', subtitle: 'Motorlu Taşıtlar Vergisi', date: mtv, estimated: false, action: { screen: null, id: null } });
    add({ id: `tire-${next(12, 1)}`, kind: 'winter_tire', title: 'Kış lastiği zamanı', subtitle: 'Ticari araçlarda 1 Aralık–1 Nisan zorunlu', date: next(12, 1), estimated: false, action: { screen: null, id: null } });
  }
  if (dates?.license_expiry) add({ id: 'license', kind: 'license', title: 'Ehliyet geçerlilik sonu', subtitle: null, date: dates.license_expiry, estimated: false, action: { screen: 'profile', id: null } });
  if (dates?.passport_expiry) add({ id: 'passport', kind: 'passport', title: 'Pasaport geçerlilik sonu', subtitle: null, date: dates.passport_expiry, estimated: false, action: { screen: 'profile', id: null } });

  return out.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 50);
}
