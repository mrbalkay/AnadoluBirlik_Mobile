import { demoRequest } from './demo';
import type { Weather } from './types';

describe('demo hava kartı', () => {
  it('konumsuz: kayıtlı il', async () => {
    const w = await demoRequest<Weather>('GET', 'weather');
    expect(w.source).toBe('city');
    expect(w.place).toBe('Ankara');
    expect(w.drive.kind).toBe('ice');
  });
  it('konumla: yer adını uygulama yazar', async () => {
    const w = await demoRequest<Weather>('GET', 'weather?lat=41.0&lng=29.0');
    expect(w.source).toBe('location');
    expect(w.place).toBeNull();
  });
});
