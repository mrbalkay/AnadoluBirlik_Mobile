/**
 * Demo arka ucu sözleşmeye uygun mu? App Store incelemesi bu verilerle
 * yapılacağı için her ekranın ihtiyaç duyduğu uç burada denenir.
 */
import { demoRequest } from './demo';
import type { CustomerDocument, Home, ProviderList, MessageThread, NotificationList, Payments, PolicyDetail, PolicySummary, QuoteResult } from './types';

jest.setTimeout(10_000);

describe('demo arka ucu', () => {
  it('ana sayfa: 15 gün kalan poliçe ve sonraki taksit', async () => {
    const h = await demoRequest<Home>('GET', 'home');
    expect(h.customer.full_name).toBe('Elif Kaya');
    expect(h.expiring[0].days_left).toBe(15);
    expect(h.next_installment?.status).toBe('due');
    expect(h.unread_notifications).toBeGreaterThan(0);
  });

  it('poliçe filtreleri', async () => {
    const all = await demoRequest<PolicySummary[]>('GET', 'policies?status=all');
    const active = await demoRequest<PolicySummary[]>('GET', 'policies?status=active');
    const past = await demoRequest<PolicySummary[]>('GET', 'policies?status=past');
    expect(all).toHaveLength(5);
    expect(active.every((p) => p.status === 'active' || p.status === 'expiring')).toBe(true);
    expect(past.map((p) => p.type_code)).toEqual(['DSK']);
  });

  it('poliçe detayı ve yenileme talebi', async () => {
    const before = await demoRequest<PolicyDetail>('GET', 'policies/101');
    expect(before.coverages.length).toBeGreaterThan(0);
    expect(before.renewal_requested).toBe(false);
    await demoRequest('POST', 'policies/101/renewal-request', {});
    const after = await demoRequest<PolicyDetail>('GET', 'policies/101');
    expect(after.renewal_requested).toBe(true);
  });

  it('bilinmeyen poliçe 404', async () => {
    await expect(demoRequest('GET', 'policies/999')).rejects.toMatchObject({ status: 404 });
  });

  it('ödemeler: kalan borç ödenmemişlerin toplamı', async () => {
    const p = await demoRequest<Payments>('GET', 'payments');
    const unpaid = p.items.filter((i) => i.status !== 'paid').reduce((a, i) => a + i.amount, 0);
    expect(p.remaining_total).toBe(unpaid);
  });

  it('bildirimler okundu işaretlenir', async () => {
    await demoRequest('POST', 'notifications/read-all');
    const n = await demoRequest<NotificationList>('GET', 'notifications?page=1');
    expect(n.unread).toBe(0);
  });

  it('mesaj gönderme ve boş mesaj reddi', async () => {
    const before = await demoRequest<MessageThread>('GET', 'messages');
    await demoRequest('POST', 'messages', { text: 'Beni arar mısınız?' });
    const after = await demoRequest<MessageThread>('GET', 'messages');
    expect(after.items).toHaveLength(before.items.length + 1);
    expect(after.items.at(-1)?.from).toBe('customer');
    await expect(demoRequest('POST', 'messages', { text: '  ' })).rejects.toThrow('Mesaj boş olamaz.');
  });

  it('teklif: tek bir "en uygun" ve en düşük fiyat', async () => {
    const r = await demoRequest<QuoteResult>('POST', 'quote', { type: 'kasko', fields: {} });
    const best = r.offers.filter((o) => o.best);
    expect(best).toHaveLength(1);
    expect(best[0].price).toBe(Math.min(...r.offers.map((o) => o.price)));
  });

  it('belge yükleme ve belgeyle teklif talebi mesaj olarak temsilciye gider', async () => {
    const d = await demoRequest<CustomerDocument>('POST', 'documents', { name: 'r.jpg', mime: 'image/jpeg', doc_type: 'ruhsat', title: 'Ruhsat' });
    expect(d.doc_type).toBe('ruhsat');
    const list = await demoRequest<CustomerDocument[]>('GET', 'documents');
    expect(list[0].id).toBe(d.id);
    const before = await demoRequest<MessageThread>('GET', 'messages');
    const r = await demoRequest<{ request_id: number }>('POST', 'quote/request', { type: 'kasko', note: 'Yenileme', document_ids: [d.id] });
    expect(r.request_id).toBeGreaterThan(0);
    const after = await demoRequest<MessageThread>('GET', 'messages');
    expect(after.items).toHaveLength(before.items.length + 1);
    expect(after.items.at(-1)?.text).toContain('Ekli belgeler: Ruhsat');
    await expect(demoRequest('POST', 'quote/request', { type: 'kasko', note: '', document_ids: [99999] })).rejects.toMatchObject({ status: 404 });
  });

  it('anlaşmalı kurumlar: TSS hastane listesi, kasko şirket sayfası, trafikte yok', async () => {
    const tss = await demoRequest<PolicyDetail>('GET', 'policies/103');
    expect(tss.providers?.hospitals?.source).toBe('list');
    expect(tss.providers?.services).toBeNull();
    const kasko = await demoRequest<PolicyDetail>('GET', 'policies/101');
    expect(kasko.providers?.services?.source).toBe('url');
    expect(kasko.insurer?.call_center).toBeTruthy();
    const trafik = await demoRequest<PolicyDetail>('GET', 'policies/102');
    expect(trafik.providers?.hospitals).toBeNull();
    expect(trafik.providers?.services).toBeNull();
    const list = await demoRequest<ProviderList>('GET', 'policies/103/providers?kind=hospital&city=%C4%B0stanbul');
    expect(list.items.every((x) => x.city === 'İstanbul')).toBe(true);
    expect(list.districts).toEqual(['Ataşehir', 'Kadıköy']);
  });
});
