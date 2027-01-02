import { demoRequest } from './demo';
import { resetDemoPhase3 } from './demoPhase3';
import { resetDemoProfile } from './demoProfile';
import type { CoverageReport, Referral, Renewal, Survey, SurveyDetail } from './types';

describe('demo Aşama 3', () => {
  beforeEach(() => {
    resetDemoProfile();
    resetDemoPhase3();
  });

  it('karne: puan 0–100, eksikler önce, evcil hayvan ve aile önerileri', async () => {
    const r = await demoRequest<CoverageReport>('GET', 'coverage-report');
    expect(r.score).not.toBeNull();
    expect(r.score!).toBeGreaterThanOrEqual(0);
    expect(r.score!).toBeLessThanOrEqual(100);
    const order = r.items.map((i) => i.status);
    expect(order.indexOf('ok') === -1 || order.lastIndexOf('missing') < order.indexOf('ok')).toBe(true);
    expect(r.items.some((i) => i.product === 'evcil')).toBe(true);
    expect(r.items.filter((i) => i.product === 'trafik').every((i) => i.mandatory)).toBe(true);
  });

  it('yenileme: seçilen teklif onaylanır, ikinci karar 409', async () => {
    const [r] = await demoRequest<Renewal[]>('GET', 'renewals');
    expect(r.status).toBe('waiting');
    const a = await demoRequest<Renewal>('POST', `renewals/${r.id}/accept`, { offer_index: 1 });
    expect(a.status).toBe('accepted');
    expect(a.accepted_index).toBe(1);
    await expect(demoRequest('POST', `renewals/${r.id}/decline`, {})).rejects.toMatchObject({ status: 409 });
  });

  it('anket: yüksek puan mağaza puanı ister, cevaplanınca listeden düşer', async () => {
    const [s] = await demoRequest<Survey[]>('GET', 'surveys/pending');
    await expect(demoRequest('POST', `surveys/${s.id}`, { score: 9 })).rejects.toMatchObject({ status: 422 });
    const r = await demoRequest<{ ask_store_review: boolean }>('POST', `surveys/${s.id}`, { score: 5 });
    expect(r.ask_store_review).toBe(true);
    expect(await demoRequest<Survey[]>('GET', 'surveys/pending')).toHaveLength(0);
    // Eski bildirime dokunulursa anket "yanıtladınız" der, kaybolmaz
    expect(await demoRequest<SurveyDetail>('GET', `surveys/${s.id}`)).toMatchObject({ status: 'answered', score: 5 });
    await expect(demoRequest('POST', `surveys/${s.id}`, { score: 4 })).rejects.toMatchObject({ status: 404 });
  });

  it('davet: kod ve bağlantı', async () => {
    const r = await demoRequest<Referral>('GET', 'referral');
    expect(r.link).toContain(r.code);
    expect(r.message).toContain(r.link);
  });
});
