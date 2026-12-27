/** Evimdeki eşyalar — oda listesi, toplamlar, hasarda hangi durumda sorulacağı. */
import type { Belonging, ClaimType, Room } from '../api/types';

export const ROOMS: { value: Room; label: string }[] = [
  { value: 'living', label: 'Salon' },
  { value: 'bedroom', label: 'Yatak odası' },
  { value: 'kitchen', label: 'Mutfak' },
  { value: 'bath', label: 'Banyo' },
  { value: 'kids', label: 'Çocuk odası' },
  { value: 'office', label: 'Çalışma odası' },
  { value: 'storage', label: 'Depo / balkon' },
  { value: 'other', label: 'Diğer' },
];
export const MAX_PHOTOS = 4;

export const totalValue = (list: Belonging[]) => list.reduce((s, x) => s + (x.price ?? 0), 0);

/** Dolu odalar, sabit sırayla */
export const byRoom = (list: Belonging[]) =>
  ROOMS.map((r) => ({ ...r, items: list.filter((x) => x.room === r.value) })).filter((r) => r.items.length);

/** Hasar bildirirken eşya listesi yalnız konut/iş yeri poliçesinde sorulur (araç hasarında anlamsız) */
export const asksBelongings = (typeCode: string, type: ClaimType | null) => ['KNT', 'ISY'].includes(typeCode) && type !== null && type !== 'accident';
