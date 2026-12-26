import { demoRequest } from './demo';
import type { ClaimDetail, ClaimSummary, CustomerDocument, PolicySummary } from './types';

const today = () => new Date().toISOString().slice(0, 10);

describe('demo hasar dosyaları', () => {
  it('liste: örnek dosya ödenmiş durumda', async () => {
    const l = await demoRequest<ClaimSummary[]>('GET', 'claims');
    expect(l.length).toBeGreaterThan(0);
    expect(l.some((c) => c.status === 'paid')).toBe(true);
  });

  it('yeni hasar: fotoğraflarla oluşturulur, beklemede başlar, zaman çizelgesi ilk kaydı', async () => {
    const pol = (await demoRequest<PolicySummary[]>('GET', 'policies?status=active')).find((p) => p.type_code === 'KSK')!;
    const doc = await demoRequest<CustomerDocument>('POST', 'documents', { name: 'h.jpg', mime: 'image/jpeg', doc_type: 'hasar', title: 'Hasar fotoğrafı' });
    const c = await demoRequest<ClaimDetail>('POST', 'claims', {
      policy_id: pol.id, type: 'accident', incident_date: today(), location: 'Kadıköy', description: 'Arkadan çarpıldı, tampon hasarlı.',
      injured: false, other_party: true, other_plate: '34 XYZ 99', report_type: 'agreed', document_ids: [doc.id],
    });
    expect(c.status).toBe('pending');
    expect(c.documents.map((d) => d.id)).toEqual([doc.id]);
    expect(c.timeline[0].note).toContain('uygulamadan');
    const added = await demoRequest<ClaimDetail>('POST', `claims/${c.id}/documents`, { document_ids: [doc.id] });
    expect(added.documents).toHaveLength(1); // aynı belge iki kez eklenmez
  });

  it('doğrulama: ileri tarih, boş açıklama, sağlık dışı geçersiz poliçe', async () => {
    const pol = (await demoRequest<PolicySummary[]>('GET', 'policies?status=active'))[0];
    const base = { policy_id: pol.id, type: 'damage', location: 'x', injured: false, other_party: false, document_ids: [] };
    await expect(demoRequest('POST', 'claims', { ...base, incident_date: '2099-01-01', description: 'Cam kırıldı burada' })).rejects.toMatchObject({ status: 422 });
    await expect(demoRequest('POST', 'claims', { ...base, incident_date: today(), description: '  ' })).rejects.toMatchObject({ status: 422 });
    await expect(demoRequest('POST', 'claims', { ...base, policy_id: 999, incident_date: today(), description: 'Cam kırıldı burada' })).rejects.toMatchObject({ status: 422 });
  });
});
