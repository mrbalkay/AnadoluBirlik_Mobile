import { demoRequest } from './demo';
import type { SafetyStatus, VehicleExpense } from './types';

describe('demo durum bildirimi ve giderler', () => {
  it('iyiyim → aynı durum aynı kayıt, yardım yeni kayıt', async () => {
    expect(await demoRequest('GET', 'safety-status')).toBeNull();
    const a = await demoRequest<SafetyStatus>('POST', 'safety-status', { status: 'ok' });
    const b = await demoRequest<SafetyStatus>('POST', 'safety-status', { status: 'ok' });
    const c = await demoRequest<SafetyStatus>('POST', 'safety-status', { status: 'help' });
    expect([b.id === a.id, c.id === a.id]).toEqual([true, false]);
    await expect(demoRequest('POST', 'safety-status', { status: 'x' })).rejects.toThrow('Geçersiz');
  });
  it('gider ekle, listele, sil', async () => {
    const q = `vehicles/expenses?plate=${encodeURIComponent('34abc123')}`;
    const n = (await demoRequest<VehicleExpense[]>('GET', q)).length;
    const x = await demoRequest<VehicleExpense>('POST', 'vehicles/expenses', { plate: '34ABC123', kind: 'fuel', amount: 10, date: '2026-01-02' });
    expect([x.plate, x.kind_label]).toEqual(['34 ABC 123', 'Yakıt / şarj']);
    expect((await demoRequest<VehicleExpense[]>('GET', q)).length).toBe(n + 1);
    await demoRequest('DELETE', `vehicles/expenses/${x.id}`);
    expect((await demoRequest<VehicleExpense[]>('GET', q)).length).toBe(n);
    await expect(demoRequest('POST', 'vehicles/expenses', { plate: '06 A 1', kind: 'fuel', amount: 10, date: '2026-01-02' })).rejects.toThrow('plaka');
  });
});
