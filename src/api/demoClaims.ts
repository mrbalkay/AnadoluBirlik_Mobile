/** Demo kipinde hasar dosyaları — CRM sözleşmesinin aynısı (Aşama 2). */
import { demoBelongingLines } from './demoHousehold';
import type { ClaimDetail, ClaimSummary, CustomerDocument, NewClaim, PolicySummary } from './types';

const TYPES: Record<string, string> = { accident: 'Kaza', theft: 'Hırsızlık', fire: 'Yangın', natural_disaster: 'Doğal Afet', damage: 'Hasar', other: 'Diğer' };
const STATUS: Record<string, string> = { pending: 'Beklemede', in_progress: 'İşlemde', approved: 'Onaylandı', rejected: 'Reddedildi', paid: 'Ödendi', closed: 'Kapatıldı' };

function fail(message: string, status = 422): never {
  throw Object.assign(new Error(message), { status });
}

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

let claims: ClaimDetail[] = [];
let seq = 500;

function seed(policies: PolicySummary[]) {
  if (claims.length) return;
  const p = policies.find((x) => x.type_code === 'KSK') ?? policies[0];
  claims = [
    {
      id: 401, claim_number: 'HSR-2026-0401', policy_id: p.id, policy_type: p.type, policy_number: p.policy_number, subject: p.subject,
      type: 'damage', type_label: 'Hasar', incident_date: daysAgo(40).slice(0, 10), status: 'paid', status_label: 'Ödendi',
      created_at: daysAgo(40), updated_at: daysAgo(12), description: 'Otoparkta ön cam kırıldı.', location: 'Kadıköy, İstanbul', lat: null, lng: null,
      injured: false, other_party: false, other_plate: null, report_type: 'none', amount: 6800, approved_amount: 6800, paid_amount: 6800,
      timeline: [
        { at: daysAgo(40), status: 'pending', status_label: 'Beklemede', note: 'Müşteri uygulamadan bildirdi.' },
        { at: daysAgo(38), status: 'in_progress', status_label: 'İşlemde', note: 'Anlaşmalı cam servisine yönlendirildi.' },
        { at: daysAgo(20), status: 'approved', status_label: 'Onaylandı', note: 'Sigorta şirketi onayladı.' },
        { at: daysAgo(12), status: 'paid', status_label: 'Ödendi', note: 'Servise ödeme yapıldı.' },
      ],
      documents: [],
    },
  ];
}

const summary = (c: ClaimDetail): ClaimSummary => {
  const { description: _d, location: _l, lat: _a, lng: _o, injured: _i, other_party: _p, other_plate: _t, report_type: _r, amount: _m, approved_amount: _ap, paid_amount: _pa, timeline: _tl, documents: _doc, ...s } = c;
  return s;
};

export function demoClaims(method: string, path: string, b: Record<string, unknown>, policies: PolicySummary[], docs: CustomerDocument[]): unknown {
  if (!path.startsWith('claims')) return undefined;
  seed(policies);

  if (path === 'claims' && method === 'GET') return claims.map(summary).sort((x, y) => y.created_at.localeCompare(x.created_at));

  if (path === 'claims' && method === 'POST') {
    const n = b as unknown as NewClaim;
    const p = policies.find((x) => x.id === n.policy_id && (x.status === 'active' || x.status === 'expiring'));
    if (!p) fail('Poliçe bulunamadı.');
    if (!TYPES[n.type]) fail('Geçersiz hasar türü.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(n.incident_date) || n.incident_date > new Date().toISOString().slice(0, 10)) fail('Olay tarihi geçersiz.');
    if (!n.description?.trim()) fail('Lütfen olayı kısaca anlatın.');
    if ((n.document_ids ?? []).length > 10) fail('En çok 10 belge eklenebilir.');
    const attached = (n.document_ids ?? []).map((id) => docs.find((d) => d.id === id)).filter(Boolean) as CustomerDocument[];
    const now = new Date().toISOString();
    const c: ClaimDetail = {
      id: ++seq, claim_number: `HSR-2026-${String(seq).padStart(4, '0')}`, policy_id: p.id, policy_type: p.type, policy_number: p.policy_number, subject: p.subject,
      type: n.type, type_label: TYPES[n.type], incident_date: n.incident_date, status: 'pending', status_label: STATUS.pending, created_at: now, updated_at: now,
      description: [n.description.trim(), demoBelongingLines(n.belonging_ids ?? [])].filter(Boolean).join('\n\n'), location: n.location || null, lat: n.lat ?? null, lng: n.lng ?? null, injured: !!n.injured, other_party: !!n.other_party,
      other_plate: n.other_plate ?? null, report_type: n.report_type ?? null, amount: null, approved_amount: null, paid_amount: null,
      timeline: [{ at: now, status: 'pending', status_label: STATUS.pending, note: 'Müşteri uygulamadan bildirdi.' }],
      documents: attached.map((d) => ({ id: d.id, title: d.title, mime: d.mime, size: d.size })),
    };
    claims = [c, ...claims];
    return c;
  }

  const m = /^claims\/(\d+)(\/documents)?$/.exec(path);
  if (m) {
    const c = claims.find((x) => x.id === Number(m[1]));
    if (!c) fail('Hasar dosyası bulunamadı.', 404);
    if (!m[2] && method === 'GET') return c;
    if (m[2] && method === 'POST') {
      const ids = (b.document_ids as number[] | undefined) ?? [];
      if (c.documents.length + ids.length > 10) fail('En çok 10 belge eklenebilir.');
      for (const id of ids) {
        const d = docs.find((x) => x.id === id);
        if (d && !c.documents.some((x) => x.id === id)) c.documents.push({ id: d.id, title: d.title, mime: d.mime, size: d.size });
      }
      c.timeline.push({ at: new Date().toISOString(), status: null, status_label: null, note: `${ids.length} yeni fotoğraf eklendi.` });
      return c;
    }
  }
  return undefined;
}
