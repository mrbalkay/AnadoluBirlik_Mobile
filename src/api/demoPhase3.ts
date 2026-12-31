/** Demo kipinde sigorta karnesi, yenileme teklifleri, anket ve davet (Aşama 3 sözleşmesi). */
import type { CoverageItem, CoverageReport, PolicySummary, Profile, Referral, Renewal, SurveyDetail } from './types';

function fail(message: string, status = 422): never {
  throw Object.assign(new Error(message), { status });
}

const norm = (s: string) => s.replace(/\s/g, '').toLocaleUpperCase('tr-TR');

export function coverage(p: Profile, policies: PolicySummary[]): CoverageReport {
  const live = policies.filter((x) => x.status === 'active' || x.status === 'expiring');
  const has = (code: string, subject?: string) => live.some((x) => x.type_code === code && (!subject || norm(x.subject).includes(norm(subject))));
  const items: CoverageItem[] = [];
  const add = (i: Omit<CoverageItem, 'policy_id'> & { policy_id?: number | null }) => items.push({ policy_id: null, ...i });

  if (p.homes.length) {
    if (!has('DSK')) add({ id: 'dask', status: 'missing', product: 'dask', title: 'DASK (zorunlu deprem sigortası)', reason: 'Konutunuz için yürürlükte DASK görünmüyor; tapu ve abonelik işlemlerinde zorunludur.', for: null, mandatory: true });
    else add({ id: 'dask', status: 'ok', product: 'dask', title: 'DASK', reason: 'Konutunuz deprem sigortalı.', for: null, mandatory: true });
    if (!has('KNT')) add({ id: 'konut', status: 'suggested', product: 'konut', title: 'Konut sigortası', reason: 'DASK yalnız binayı karşılar; eşya, su baskını, hırsızlık ve yangın için konut sigortası önerilir.', for: null, mandatory: false });
    else add({ id: 'konut', status: 'ok', product: 'konut', title: 'Konut sigortası', reason: 'Eşyalarınız güvence altında.', for: null, mandatory: false });
  }
  for (const v of p.vehicles.filter((x) => !x.sold_at)) {
    add(has('TRF', v.plate) ? { id: `trf-${v.plate}`, status: 'ok', product: 'trafik', title: 'Trafik sigortası', reason: 'Yürürlükte.', for: v.plate, mandatory: true } : { id: `trf-${v.plate}`, status: 'missing', product: 'trafik', title: 'Trafik sigortası (zorunlu)', reason: 'Bu araç için yürürlükte trafik sigortası görünmüyor.', for: v.plate, mandatory: true });
    add(has('KSK', v.plate) ? { id: `ksk-${v.plate}`, status: 'ok', product: 'kasko', title: 'Kasko', reason: 'Aracınız kaskolu.', for: v.plate, mandatory: false } : { id: `ksk-${v.plate}`, status: 'suggested', product: 'kasko', title: 'Kasko', reason: 'Trafik sigortası yalnız karşı tarafın zararını öder; kendi aracınız için kasko önerilir.', for: v.plate, mandatory: false });
  }
  const family = [p.spouse?.name, ...p.children.map((c) => c.name)].filter(Boolean) as string[];
  const tss = live.find((x) => x.type_code === 'TSS');
  for (const n of family) {
    const inPlan = !!tss && /aile|\d+ kişi/i.test(tss.subject);
    add(inPlan ? { id: `tss-${n}`, status: 'ok', product: 'tss', title: 'Tamamlayıcı sağlık', reason: 'Aile poliçesinde.', for: n, mandatory: false } : { id: `tss-${n}`, status: 'suggested', product: 'tss', title: 'Tamamlayıcı sağlık', reason: 'Özel hastanelerde fark ödemeden tedavi için TSS önerilir.', for: n, mandatory: false });
  }
  if (p.pets.length) add({ id: 'pet', status: 'suggested', product: 'evcil', title: 'Evcil hayvan sigortası', reason: `${p.pets[0].name} için veteriner masraflarını karşılar.`, for: p.pets[0].name, mandatory: false });
  for (const x of live) {
    if (x.status === 'expiring') add({ id: `exp-${x.id}`, status: 'expiring', product: x.type_code.toLowerCase(), title: `${x.type} yenileme zamanı`, reason: `${x.days_left} gün içinde bitiyor.`, for: x.subject, mandatory: false, policy_id: x.id });
  }

  const w = (i: CoverageItem) => (i.mandatory ? 3 : 1);
  const scored = items.filter((i) => i.status !== 'expiring');
  const total = scored.reduce((a, i) => a + w(i), 0);
  const ok = scored.filter((i) => i.status === 'ok').reduce((a, i) => a + w(i), 0);
  const score = total ? Math.round((ok / total) * 100) : null;
  const open = items.filter((i) => i.status === 'missing' || i.status === 'suggested').length;
  const order = { missing: 0, expiring: 1, suggested: 2, ok: 3 } as const;
  return {
    score,
    summary: score === null ? 'Bilgilerinizi tamamlayın, karnenizi çıkaralım.' : open ? `${open} konuda güvenceniz eksik.` : 'Tebrikler, güvenceniz tam.',
    items: items.sort((a, b) => order[a.status] - order[b.status]),
  };
}

let renewals: Renewal[] | null = null;
const seedSurveys = (): SurveyDetail[] => [
  {
    id: 71,
    context: 'claim',
    title: 'Hasar dosyanız sonuçlandı',
    question: 'Cam hasarı sürecinden ne kadar memnun kaldınız?',
    questions: [
      { key: 'info', label: 'Süreç boyunca bilgilendirilmeniz' },
      { key: 'speed', label: 'Dosyanızın sonuçlanma hızı' },
      { key: 'rep', label: 'Temsilcinizin desteği' },
    ],
    status: 'pending',
    score: null,
  },
];
let surveys = seedSurveys();

function seedRenewals(policies: PolicySummary[]): Renewal[] {
  if (renewals) return renewals;
  const k = policies.find((x) => x.type_code === 'KSK' && x.status === 'expiring');
  renewals = k
    ? [{
        id: 301, policy_id: k.id, policy_type: k.type, subject: k.subject, end_date: k.end_date,
        current: { company: k.company, premium: k.premium }, status: 'waiting', accepted_index: null,
        valid_until: k.end_date, created_at: new Date(Date.now() - 86_400_000).toISOString(),
        offers: [
          { index: 0, company: 'Türkiye Sigorta', premium: 21400, note: 'Mevcut teminatlar, ikame araç 15 gün', recommended: true },
          { index: 1, company: 'Allianz Sigorta', premium: 22950, note: 'Cam muafiyetsiz, mini onarım dahil', recommended: false },
          { index: 2, company: 'Anadolu Sigorta', premium: 23800, note: 'Yetkili servis, kişisel eşya teminatı', recommended: false },
        ],
      }]
    : [];
  return renewals;
}

export function demoPhase3(method: string, path: string, b: Record<string, unknown>, p: Profile, policies: PolicySummary[]): unknown {
  if (path === 'coverage-report' && method === 'GET') return coverage(p, policies);

  if (path === 'renewals' && method === 'GET') return seedRenewals(policies);
  const m = /^renewals\/(\d+)\/(accept|decline)$/.exec(path);
  if (m && method === 'POST') {
    const r = seedRenewals(policies).find((x) => x.id === Number(m[1]));
    if (!r) fail('Yenileme teklifi bulunamadı.', 404);
    if (r.status !== 'waiting') fail('Bu teklif için karar zaten verilmiş.', 409);
    if (m[2] === 'accept') {
      const i = Number(b.offer_index);
      if (!r.offers.some((o) => o.index === i)) fail('Geçersiz teklif seçimi.');
      r.status = 'accepted';
      r.accepted_index = i;
    } else r.status = 'declined';
    return r;
  }

  if (path === 'surveys/pending' && method === 'GET') return surveys.filter((x) => x.status === 'pending');
  const s = /^surveys\/(\d+)$/.exec(path);
  const survey = s ? surveys.find((x) => x.id === Number(s[1])) : undefined;
  if (s && method === 'GET') return survey ?? fail('Anket bulunamadı.', 404);
  if (s && method === 'POST') {
    const score = Number(b.score);
    if (!(score >= 1 && score <= 5)) fail('Puan 1 ile 5 arasında olmalı.');
    if (survey?.status !== 'pending') fail('Anket bulunamadı.', 404);
    surveys = surveys.map((x) => (x.id === survey.id ? { ...x, status: 'answered', score } : x));
    return { ask_store_review: score >= 4 };
  }

  if (path === 'referral' && method === 'GET') {
    const r: Referral = {
      code: 'ELIF24',
      link: 'https://crm.anadolubirliksigorta.com.tr/davet/ELIF24',
      message: 'Sigortalarım için AnadoluBirlik Sigorta\'yı kullanıyorum; temsilcileri çok ilgili. Sen de teklif almak istersen: https://crm.anadolubirliksigorta.com.tr/davet/ELIF24',
      invited: 2,
      converted: 1,
    };
    return r;
  }
  return undefined;
}

export function resetDemoPhase3() {
  renewals = null;
  surveys = seedSurveys();
}
