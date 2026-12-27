/**
 * Demo kipi — telefonda çalışan örnek arka uç.
 *
 * Neden var: App Store incelemesi çalışan bir hesap ister ve CRM'deki müşteri
 * API'si canlıya çıkmadan önce de uygulamanın denenebilmesi gerekir. Veriler
 * tamamen kurgusaldır; gerçek bir müşteriye ait değildir.
 *
 * Tarihler bugüne göre üretilir ki "15 gün kaldı" gibi durumlar her gün
 * doğru görünsün.
 */
import type {
  AppNotification,
  Provider,
  ProviderKind,
  ProviderList,
  CustomerDocument,
  Home,
  Installment,
  LoginResult,
  Message,
  MessageThread,
  NotificationList,
  Payments,
  PolicyDetail,
  PolicySummary,
  QuotePrefill,
  QuoteProduct,
  QuoteResult,
  Representative,
  Settings,
} from './types';
import { demoProfile, demoProfileState } from './demoProfile';
import { demoReminders } from './demoReminders';
import { demoClaims } from './demoClaims';
import { demoPhase3 } from './demoPhase3';
import { demoSafety } from './demoSafety';
import { demoHousehold } from './demoHousehold';

const iso = (offsetDays: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const isoTime = (offsetDays: number, hh: number, mm: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  d.setHours(hh, mm, 0, 0);
  return d.toISOString();
};
const DEMO_PROVIDERS: Record<ProviderKind, Provider[]> = {
  hospital: [
    { id: 1, name: 'Örnek Hastanesi Kadıköy', type: 'Hastane', city: 'İstanbul', district: 'Kadıköy', address: 'Örnek Cad. No:1', phone: '+902160000000', brands: null, networks: 'Altın, Platin', lat: 40.99, lng: 29.03 },
    { id: 2, name: 'Örnek Tıp Merkezi Ataşehir', type: 'Tıp Merkezi', city: 'İstanbul', district: 'Ataşehir', address: 'Deneme Sok. No:5', phone: '+902160000001', brands: null, networks: 'Altın', lat: null, lng: null },
    { id: 3, name: 'Örnek Hastanesi Çankaya', type: 'Hastane', city: 'Ankara', district: 'Çankaya', address: 'Örnek Bulvarı No:10', phone: '+903120000000', brands: null, networks: null, lat: null, lng: null },
  ],
  service: [],
};

const DOC_LABEL: Record<string, string> = { ruhsat: 'Ruhsat', kimlik: 'Kimlik', ehliyet: 'Ehliyet', tapu: 'Tapu', police: 'Poliçe', diger: 'Belge' };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const customer = {
  id: 1,
  first_name: 'Elif',
  last_name: 'Kaya',
  full_name: 'Elif Kaya',
  email: 'demo@anadolubirliksigorta.com.tr',
  phone: '5000000000',
  tc_masked: '•••••••• 418',
  birth_date: '1988-04-12',
  city: 'İstanbul',
};

const rep: Representative = {
  id: 1,
  name: 'Ayşe Yılmaz',
  title: 'Kıdemli Müşteri Temsilcisi',
  phone: '+908500000000',
  whatsapp: '+905000000000',
  email: 'temsilci@ornek.com',
  photo_url: null,
  online: true,
};

/** Satılan aracın trafik / kasko poliçesi geçmişe düşer (CRM ile aynı kural) */
function withSold(list: PolicySummary[]): PolicySummary[] {
  const sold = demoProfileState()
    .vehicles.filter((v) => v.sold_at)
    .map((v) => ({ key: v.plate.replace(/\s/g, '').toLocaleUpperCase('tr-TR'), at: v.sold_at as string }));
  if (!sold.length) return list;
  return list.map((p) => {
    const s = sold.find((x) => p.subject.replace(/\s/g, '').toLocaleUpperCase('tr-TR').includes(x.key));
    return s && (p.type_code === 'KSK' || p.type_code === 'TRF') && p.start_date <= s.at ? { ...p, status: 'past', vehicle_sold: true } : p;
  });
}

function policies(): PolicySummary[] {
  return withSold([
    { id: 101, policy_number: '1200 4587 3321', type: 'Kasko', type_code: 'KSK', company: 'Türkiye Sigorta', subject: '34 ABC 123', start_date: iso(-350), end_date: iso(15), days_left: 15, status: 'expiring', premium: 22200, payment_type: 'Kredi kartı', installments: { paid: 11, total: 12, amount: 1850 } },
    { id: 102, policy_number: '1200 4587 3322', type: 'Trafik', type_code: 'TRF', company: 'Türkiye Sigorta', subject: '34 ABC 123', start_date: iso(-350), end_date: iso(15), days_left: 15, status: 'expiring', premium: 6400, payment_type: 'Peşin', installments: null },
    { id: 103, policy_number: 'TSS-778120', type: 'Tamamlayıcı Sağlık', type_code: 'TSS', company: 'Anadolu Hayat', subject: 'Aile · 3 kişi', start_date: iso(-270), end_date: iso(95), days_left: 95, status: 'active', premium: 18600, payment_type: 'Kredi kartı', installments: { paid: 9, total: 12, amount: 1550 } },
    { id: 104, policy_number: 'KNT-55410', type: 'Konut', type_code: 'KNT', company: 'Türkiye Sigorta', subject: 'Kadıköy / İstanbul', start_date: iso(-165), end_date: iso(200), days_left: 200, status: 'active', premium: 13950, payment_type: 'Kredi kartı', installments: { paid: 6, total: 9, amount: 1550 } },
    { id: 105, policy_number: 'DASK-9081', type: 'DASK', type_code: 'DSK', company: 'TCIP', subject: 'Kadıköy / İstanbul', start_date: iso(-530), end_date: iso(-165), days_left: -165, status: 'past', premium: 1450, payment_type: 'Peşin', installments: null },
  ]);
}

function detail(id: number): PolicyDetail {
  const p = policies().find((x) => x.id === id);
  if (!p) throw Object.assign(new Error('Poliçe bulunamadı.'), { status: 404 });
  const coverages: Record<string, { name: string; value: string }[]> = {
    KSK: [
      { name: 'Araç değeri', value: '₺1.250.000' },
      { name: 'İMM', value: 'Sınırsız' },
      { name: 'Yol yardım', value: 'Yılda 2 kez' },
      { name: 'İkame araç', value: '15 gün' },
    ],
    TRF: [
      { name: 'Maddi (araç başı)', value: '₺300.000' },
      { name: 'Sağlık gideri (kişi başı)', value: '₺2.700.000' },
    ],
    TSS: [
      { name: 'Yatarak tedavi', value: 'Limitsiz' },
      { name: 'Ayakta tedavi', value: 'Yılda 10 vaka' },
    ],
    KNT: [
      { name: 'Bina', value: '₺2.000.000' },
      { name: 'Eşya', value: '₺400.000' },
      { name: 'Hırsızlık', value: 'Dahil' },
    ],
    DSK: [{ name: 'Deprem teminatı', value: '₺640.000' }],
  };
  const isHealth = p.type_code === 'TSS';
  const isKasko = p.type_code === 'KSK';
  return {
    ...p,
    insurer: { name: p.company, call_center: p.company === 'TCIP' ? null : '+908500000000' },
    network: isHealth ? 'Altın Network' : null,
    providers: {
      hospitals: isHealth ? { source: 'list', url: null, count: DEMO_PROVIDERS.hospital.length } : null,
      services: isKasko ? { source: 'url', url: 'https://anadolubirliksigorta.com.tr', count: null } : null,
    },
    coverages: coverages[p.type_code] ?? [],
    documents: [{ id: p.id * 10, name: `${p.type} Poliçesi.pdf`, kind: 'policy', size: 182000 }],
    renewal_requested: renewalRequested.has(id),
  };
}

function installments(): Installment[] {
  return [
    { id: 1, policy_id: 101, policy_type: 'Kasko', label: 'Kasko · 12/12', due_date: iso(11), amount: 1850, status: 'due' },
    { id: 2, policy_id: 103, policy_type: 'TSS', label: 'TSS · 10/12', due_date: iso(28), amount: 1550, status: 'planned' },
    { id: 3, policy_id: 104, policy_type: 'Konut', label: 'Konut · 7/9', due_date: iso(42), amount: 1550, status: 'planned' },
    { id: 4, policy_id: 101, policy_type: 'Kasko', label: 'Kasko · 11/12', due_date: iso(-19), amount: 1850, status: 'paid' },
    { id: 5, policy_id: 103, policy_type: 'TSS', label: 'TSS · 9/12', due_date: iso(-3), amount: 1550, status: 'paid' },
  ];
}

let notifications: AppNotification[] = [
  { id: 6, kind: 'weather_alert', title: 'Yarın İstanbul\'da dolu bekleniyor', body: 'Aracınızı mümkünse kapalı alana alın. Hasar olursa temsilcinize uygulamadan ulaşabilirsiniz.', created_at: isoTime(0, 17, 30), read: false, target: { screen: null, id: null } },
  { id: 5, kind: 'policy_expiring', title: 'Poliçeniz 15 gün içinde bitiyor', body: '34 ABC 123 Kasko ve Trafik poliçeleriniz sona eriyor. Temsilciniz yenileme teklifinizi hazırlıyor.', created_at: isoTime(0, 9, 0), read: false, target: { screen: 'policy', id: 101 } },
  { id: 4, kind: 'rep_reply', title: 'Ayşe Yılmaz yanıtladı', body: '"Elif Hanım, yenileme için 3 şirketten fiyat aldım, uygun olanı birlikte seçelim."', created_at: isoTime(0, 8, 42), read: false, target: { screen: 'messages', id: null } },
  { id: 3, kind: 'payment_received', title: 'Ödemeniz alındı', body: 'TSS 9. taksit · ₺1.550,00 · Teşekkür ederiz.', created_at: isoTime(-3, 10, 15), read: false, target: { screen: 'payments', id: null } },
  { id: 2, kind: 'installment_due', title: 'Taksit hatırlatması', body: 'Kasko son taksidi ₺1.850 · 11 gün sonra.', created_at: isoTime(-4, 9, 0), read: true, target: { screen: 'payments', id: null } },
  { id: 1, kind: 'quote_ready', title: 'Teklifiniz hazır', body: 'Konut sigortası · 3 teklif · En uygun ₺2.180/yıl', created_at: isoTime(-6, 16, 30), read: true, target: { screen: 'quote', id: null } },
];

let messages: Message[] = [
  { id: 1, from: 'customer', text: 'Merhaba Ayşe Hanım, kasko poliçem bitiyor. Yenileme yapabilir miyiz?', created_at: isoTime(0, 8, 31), author_name: 'Elif Kaya' },
  { id: 2, from: 'staff', text: 'Merhaba Elif Hanım, elbette. 3 şirketten fiyat aldım; en uygunu mevcut teminatlarla ₺21.400.', created_at: isoTime(0, 8, 42), author_name: 'Ayşe Yılmaz' },
  { id: 3, from: 'staff', text: 'Onaylarsanız bugün poliçeleştirebilirim.', created_at: isoTime(0, 8, 43), author_name: 'Ayşe Yılmaz' },
];

let documents: CustomerDocument[] = [
  { id: 900, title: 'Kasko Poliçesi', doc_type: 'police', mime: 'application/pdf', size: 182000, created_at: isoTime(-30, 11, 0), uploaded_by: 'staff' },
];
let docSeq = 900;

let settings: Settings = { installment_reminder: true, reminder_days: 3, policy_reminder_days: 15, life_reminders: true, weather_alerts: true };
const renewalRequested = new Set<number>();
let requestSeq = 500;

const products: QuoteProduct[] = [
  { code: 'trafik', label: 'Trafik', sub: 'Zorunlu', enabled: true },
  { code: 'kasko', label: 'Kasko', sub: 'Aracınız', enabled: true },
  { code: 'tss', label: 'Sağlık', sub: 'TSS', enabled: true },
  { code: 'konut', label: 'Konut', sub: 'Eviniz', enabled: true },
  { code: 'dask', label: 'DASK', sub: 'Deprem', enabled: true },
  { code: 'seyahat', label: 'Seyahat', sub: 'Yurt dışı', enabled: true },
];

const offerTable: Record<string, [string, string, number][]> = {
  trafik: [['Türkiye Sigorta', 'Basamak indirimi uygulandı', 6150], ['Sompo Sigorta', 'İMM ek teminat dahil', 6390], ['Allianz Sigorta', 'Standart', 6720]],
  kasko: [['Türkiye Sigorta', 'Mevcut teminatlar · İkame 15 gün', 21400], ['Sompo Sigorta', 'Mini onarım dahil', 22950], ['Allianz Sigorta', 'Cam muafiyetsiz', 23600]],
  tss: [['Anadolu Hayat', 'Aile · 3 kişi', 17900], ['Türkiye Sigorta', 'Aile · 3 kişi', 18750]],
  konut: [['Türkiye Sigorta', 'Bina + eşya', 2180], ['Sompo Sigorta', 'Bina + eşya + cam', 2420]],
  dask: [['TCIP', 'Zorunlu deprem sigortası', 1520]],
  seyahat: [['Allianz Sigorta', 'Schengen · 30 gün', 890], ['Türkiye Sigorta', 'Schengen · 30 gün', 940]],
};

function demoError(message: string, status = 400): never {
  throw Object.assign(new Error(message), { status });
}

export async function demoRequest<T>(method: string, rawPath: string, body?: unknown): Promise<T> {
  await wait(250);
  const [path, query = ''] = rawPath.replace(/^\/+/, '').split('?');
  const params = new URLSearchParams(query);
  const b = (body ?? {}) as Record<string, unknown>;
  const seg = path.split('/');
  const r = (v: unknown) => v as T;

  if (method === 'POST' && path === 'auth/login') return r({ token: 'demo', customer } satisfies LoginResult);
  if (path === 'auth/logout' || path === 'auth/forgot' || path === 'device/push-token') return r(null);
  if (path === 'me') return r(customer);
  if (path === 'representative') return r(rep);

  if (path === 'home') {
    const list = policies();
    const inst = installments();
    return r({
      customer,
      representative: rep,
      active_policy_count: list.filter((p) => p.status !== 'past' && p.status !== 'cancelled').length,
      expiring: list.filter((p) => p.status === 'expiring'),
      next_installment: inst.find((i) => i.status === 'due' || i.status === 'overdue') ?? inst.find((i) => i.status === 'planned') ?? null,
      unread_notifications: notifications.filter((n) => !n.read).length,
      celebration: { kind: 'anniversary', title: 'Bizimle 3. yılınız', message: 'Üç yıldır bize güvendiğiniz için teşekkür ederiz, Elif Hanım. Temsilciniz Ayşe Yılmaz ve AnadoluBirlik ailesi olarak her zaman yanınızdayız.', years: 3 },
    } satisfies Home);
  }

  if (path === 'policies') {
    const s = params.get('status') ?? 'all';
    const list = policies().filter((p) =>
      s === 'all' ? true : s === 'active' ? p.status === 'active' || p.status === 'expiring' : p.status === s,
    );
    return r(list);
  }
  if (seg[0] === 'policies' && seg.length === 2) return r(detail(Number(seg[1])));
  if (seg[0] === 'policies' && seg[2] === 'providers') {
    detail(Number(seg[1])); // sahiplik / 404
    const kind = (params.get('kind') === 'service' ? 'service' : 'hospital') as ProviderKind;
    const city = params.get('city') ?? '';
    const district = params.get('district') ?? '';
    const q = (params.get('q') ?? '').toLocaleLowerCase('tr-TR');
    const all = DEMO_PROVIDERS[kind];
    const items = all.filter((x) => (!city || x.city === city) && (!district || x.district === district) && (!q || x.name.toLocaleLowerCase('tr-TR').includes(q)));
    return r({
      items,
      cities: [...new Set(all.map((x) => x.city))].sort((a, b) => a.localeCompare(b, 'tr')),
      districts: city ? [...new Set(all.filter((x) => x.city === city).map((x) => x.district))].sort((a, b) => a.localeCompare(b, 'tr')) : [],
      pagination: { total: items.length, page: 1, per_page: 30, total_pages: 1 },
      updated_at: isoTime(-2, 10, 0),
    } satisfies ProviderList);
  }
  if (seg[0] === 'policies' && seg[2] === 'renewal-request' && method === 'POST') {
    renewalRequested.add(Number(seg[1]));
    return r({ request_id: ++requestSeq });
  }

  if (path === 'payments') {
    const items = installments();
    return r({
      next: items.find((i) => i.status === 'due') ?? null,
      remaining_total: items.filter((i) => i.status !== 'paid').reduce((a, i) => a + i.amount, 0),
      paid_this_year: 31420,
      items,
    } satisfies Payments);
  }

  if (path === 'notifications') {
    return r({ items: notifications, unread: notifications.filter((n) => !n.read).length } satisfies NotificationList);
  }
  if (path === 'notifications/read-all') {
    notifications = notifications.map((n) => ({ ...n, read: true }));
    return r(null);
  }
  if (seg[0] === 'notifications' && seg[2] === 'read') {
    notifications = notifications.map((n) => (n.id === Number(seg[1]) ? { ...n, read: true } : n));
    return r(null);
  }

  if (path === 'messages' && method === 'GET') return r({ items: messages, representative: rep } satisfies MessageThread);
  if (path === 'messages' && method === 'POST') {
    const text = String(b.text ?? '').trim();
    if (!text) demoError('Mesaj boş olamaz.');
    const m: Message = { id: messages.length + 1, from: 'customer', text, created_at: new Date().toISOString(), author_name: customer.full_name };
    messages = [...messages, m];
    return r(m);
  }

  if (path === 'quote/products') return r(products);
  if (path === 'quote/prefill') {
    return r({
      fields: { plate: '34 ABC 123', license_serial: 'AB 123456', tc_masked: customer.tc_masked, birth_date: customer.birth_date },
      missing: [],
    } satisfies QuotePrefill);
  }
  if (path === 'quote' && method === 'POST') {
    await wait(1200);
    const rows = offerTable[String(b.type)] ?? [];
    const min = Math.min(...rows.map((x) => x[2]));
    return r({
      request_id: ++requestSeq,
      offers: rows.map(([company, note, price]) => ({ company, note, price, currency: 'TRY' as const, best: price === min })),
      is_estimate: false,
    } satisfies QuoteResult);
  }
  if (seg[0] === 'quote' && seg[2] === 'select') return r(null);

  if (path === 'documents' && method === 'GET') return r(documents);
  if (path === 'documents' && method === 'POST') {
    const d: CustomerDocument = {
      id: ++docSeq,
      title: String(b.title || DOC_LABEL[String(b.doc_type)] || 'Belge'),
      doc_type: (String(b.doc_type) as CustomerDocument['doc_type']) || 'diger',
      mime: String(b.mime || 'image/jpeg'),
      size: null,
      created_at: new Date().toISOString(),
      uploaded_by: 'customer',
    };
    documents = [d, ...documents];
    return r(d);
  }
  if (path === 'quote/request' && method === 'POST') {
    const ids = (b.document_ids as number[] | undefined) ?? [];
    if (ids.some((id) => !documents.find((d) => d.id === id))) demoError('Belge bulunamadı.', 404);
    const ekler = ids.map((id) => documents.find((d) => d.id === id)!.title).join(', ');
    messages = [...messages, { id: messages.length + 1, from: 'customer', text: `Teklif talebi: ${String(b.type)}${b.note ? ` — ${String(b.note)}` : ''}${ekler ? ` · Ekli belgeler: ${ekler}` : ''}`, created_at: new Date().toISOString(), author_name: customer.full_name }];
    return r({ request_id: ++requestSeq });
  }
  if (path === 'settings' && method === 'GET') return r(settings);
  if (path === 'settings' && method === 'PUT') {
    settings = { ...settings, ...(b as Partial<Settings>) };
    return r(settings);
  }

  const card = /^policies\/(\d+)\/card$/.exec(path);
  if (card && method === 'GET') {
    const d = detail(Number(card[1]));
    return r({
      policy_number: d.policy_number, company: d.company, insured: customer.full_name, subject: d.subject, type: d.type,
      start_date: d.start_date, end_date: d.end_date, call_center: d.insurer?.call_center ?? null,
      verify_url: `https://crm.anadolubirliksigorta.com.tr/dogrula/demo${d.id}`, issued_at: new Date().toISOString(),
    });
  }

  if (path === 'safety-status' || path.startsWith('vehicles/expenses')) {
    const v = demoSafety(method, path, params, b, demoProfileState().vehicles);
    if (v !== undefined) return r(v);
  }

  const hh = demoHousehold(method, path, b, policies(), (id) => detail(id));
  if (hh !== undefined) return r(hh);

  if (path === 'reminders' && method === 'GET') return r(demoReminders(demoProfileState(), policies(), installments()));

  if (path === 'weather' && method === 'GET') {
    return r({
      source: params.has('lat') ? 'location' : 'city',
      place: params.has('lat') ? null : 'Ankara',
      now: { temp: 1, feels: -3, label: 'Parçalı bulutlu', icon: 'cloudSun' },
      today: { min: -4, max: 5, rain_chance: 20 },
      drive: {
        level: 'danger',
        kind: 'ice',
        title: 'Buzlanma riski',
        text: 'Yollar buzlu olabilir. Yavaş gidin, takip mesafenizi artırın; köprü ve gölgeli kesimlere dikkat edin.',
      },
    });
  }

  const p3 = demoPhase3(method, path, b, demoProfileState(), policies());
  if (p3 !== undefined) return r(p3);

  const cl = demoClaims(method, path, b, policies(), documents);
  if (cl !== undefined) return r(cl);

  const prof = demoProfile(method, path, b);
  if (prof !== undefined) return r(prof);

  demoError('Bu işlem demo hesabında desteklenmiyor.', 404);
}
