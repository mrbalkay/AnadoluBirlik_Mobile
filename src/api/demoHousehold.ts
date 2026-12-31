/** Demo kipinde aile paylaşımı, ev eşyaları ve cüzdan — CRM sözleşmesinin aynısı (2026-12-27). */
import { ROOMS } from '../utils/belongings';
import type { Belonging, BelongingInput, GivenShare, PolicyDetail, PolicySummary, ReceivedShare, SharedPolicy, SharedPolicyDetail, ShareInput, Sharing } from './types';

function fail(message: string, code: string, status = 422): never {
  throw Object.assign(new Error(message), { status, code });
}
const NO_PDF = ['TSS', 'OSS', 'SYH', 'HYT', 'FKZ'];
const consent = {
  version: '2026-12-27',
  text: 'Seçtiğim poliçelerin numarasını, konusunu, tarihlerini ve teminatlarını kodu vereceğim kişinin uygulamada görmesine açık rıza veriyorum. İstediğim an kaldırabilirim.',
};
/** Demo hesabında başkasının kodu olarak kabul edilir */
export const DEMO_CODE = 'DEMO-2026';

type Stored = { id: number; label: string; member_name: string | null; accepted_at: string | null; code_expires_at: string; include_pdf: boolean; ids: number[] };
let seq = 700;
let given: Stored[] = [];
let received = false;
let items: Belonging[] | null = null;

const shared = (p: PolicySummary): SharedPolicy => ({
  id: p.id, policy_number: p.policy_number, type: p.type, type_code: p.type_code, company: p.company, subject: p.subject,
  start_date: p.start_date, end_date: p.end_date, days_left: p.days_left, status: p.status,
});

/** Demo hesabına "Zeynep" tarafından açılan örnek poliçe */
const guest = (list: PolicySummary[]): SharedPolicy => {
  const p = list.find((x) => x.type_code === 'KSK') ?? list[0];
  return { ...shared(p), id: 9001, policy_number: 'KSK-7781204', subject: '06 ZYN 45' };
};

const label = (room: string) => ROOMS.find((x) => x.value === room)?.label ?? 'Diğer';
const seed = (): Belonging[] =>
  ([
    ['Televizyon', 'living', 'LG OLED C4', 'SN 40K112', 62000, '2025-11-22'],
    ['Buzdolabı', 'kitchen', 'Bosch', null, 38500, '2024-06-10'],
    ['Dizüstü bilgisayar', 'office', 'MacBook Air', 'C02XL0', 54000, '2026-02-03'],
  ] as const).map(([name, room, brand, serial_no, price, purchased_at]) => ({ id: ++seq, name, room, room_label: label(room), brand, serial_no, price, purchased_at, photos: [] }));

/** Hasar açıklamasına eklenen liste (CRM'de App\Services\Belongings::forClaim) */
export function demoBelongingLines(ids: number[]): string {
  const rows = (items ?? []).filter((x) => ids.includes(x.id));
  return rows.length ? `Zarar gören eşyalar (müşterinin kendi listesinden):\n${rows.map((x) => `- ${[x.name, x.room_label, x.brand].filter(Boolean).join(' · ')}`).join('\n')}` : '';
}

export function demoHousehold(method: string, path: string, b: Record<string, unknown>, policies: PolicySummary[], detail: (id: number) => PolicyDetail): unknown {
  const seg = path.split('/');

  if (seg[0] === 'policies' && seg[2] === 'wallet' && method === 'GET') return { apple_url: null, google_url: null };

  if (seg[0] === 'sharing') {
    const out = (g: Stored): GivenShare => ({
      id: g.id, label: g.label, member_name: g.member_name, accepted_at: g.accepted_at, code_expires_at: g.code_expires_at, include_pdf: g.include_pdf,
      policies: policies.filter((p) => g.ids.includes(p.id)).map(shared),
    });
    const got = (): ReceivedShare[] => (received ? [{ id: 990, owner_name: 'Zeynep Yılmaz', policies: [guest(policies)] }] : []);
    const all = (): Sharing => ({ given: given.map(out), received: got(), consent });
    const check = (v: ShareInput) => {
      if (v.consent !== true) fail('Paylaşmak için onay kutusunu işaretleyin.', 'consent_required');
      if (!v.policy_ids?.length) fail('En az bir poliçe seçin.', 'no_policies');
    };
    if (path === 'sharing' && method === 'GET') return all();
    if (path === 'sharing' && method === 'POST') {
      const v = b as unknown as ShareInput;
      if (!v.label?.trim()) fail('Kiminle paylaştığınızı yazın.', 'missing_label');
      check(v);
      const g: Stored = { id: ++seq, label: v.label.trim(), member_name: null, accepted_at: null, code_expires_at: new Date(Date.now() + 48 * 3_600_000).toISOString(), include_pdf: v.include_pdf, ids: v.policy_ids };
      given = [g, ...given];
      return { code: 'K7MD-4PXR', share: out(g) };
    }
    if (path === 'sharing/accept' && method === 'POST') {
      if (String(b.code ?? '').trim().toUpperCase() !== DEMO_CODE) fail('Kod geçersiz ya da süresi dolmuş.', 'invalid_code');
      received = true;
      return all();
    }
    const id = Number(seg[1]);
    if (seg[2] === 'policies') {
      if (!received || id !== 990 || Number(seg[3]) !== 9001) fail('Poliçe bulunamadı.', 'not_found', 404);
      const p = policies.find((x) => x.type_code === 'KSK') ?? policies[0];
      const d = detail(p.id);
      return { ...guest(policies), owner_name: 'Zeynep Yılmaz', coverages: d.coverages, coverage_guide: d.coverage_guide, documents: NO_PDF.includes(p.type_code) ? [] : d.documents, call_center: d.insurer?.call_center ?? null, verify_url: null } satisfies SharedPolicyDetail;
    }
    const g = given.find((x) => x.id === id);
    if (method === 'DELETE') {
      if (id === 990 && received) received = false;
      else if (g) given = given.filter((x) => x.id !== id);
      else fail('Paylaşım bulunamadı.', 'not_found', 404);
      return null;
    }
    if (method === 'PUT') {
      if (!g) fail('Paylaşım bulunamadı.', 'not_found', 404);
      const v = b as unknown as ShareInput;
      check(v);
      g.ids = v.policy_ids;
      g.include_pdf = v.include_pdf;
      return out(g);
    }
    return undefined;
  }

  if (seg[0] === 'belongings') {
    items ??= seed();
    const list = items;
    if (path === 'belongings' && method === 'GET') return list;
    const clean = (): Omit<Belonging, 'id' | 'photos'> => {
      const v = b as unknown as BelongingInput;
      if (!v.name?.trim()) fail('Eşyanın adını yazın.', 'missing_name');
      return { name: v.name.trim(), room: v.room, room_label: label(v.room), brand: v.brand ?? null, serial_no: v.serial_no ?? null, price: v.price ?? null, purchased_at: v.purchased_at ?? null };
    };
    if (path === 'belongings' && method === 'POST') {
      const x: Belonging = { id: ++seq, ...clean(), photos: [] };
      items = [x, ...list];
      return x;
    }
    const x = list.find((i) => i.id === Number(seg[1]));
    if (!x) fail('Eşya bulunamadı.', 'not_found', 404);
    const put = (n: Belonging) => {
      items = list.map((i) => (i.id === n.id ? n : i));
      return n;
    };
    if (seg[2] === 'photos' && method === 'POST') {
      if (x.photos.length >= 4) fail('Bir eşyaya en çok 4 fotoğraf eklenebilir.', 'too_many_photos');
      return put({ ...x, photos: [...x.photos, { id: ++seq, kind: b.kind === 'invoice' ? 'invoice' : 'item', uri: String(b.uri ?? '') }] });
    }
    if (seg[2] === 'photos' && method === 'DELETE') return put({ ...x, photos: x.photos.filter((f) => f.id !== Number(seg[3])) });
    if (method === 'PUT') return put({ ...x, ...clean() });
    if (method === 'DELETE') {
      items = list.filter((i) => i.id !== x.id);
      return null;
    }
  }
  return undefined;
}
