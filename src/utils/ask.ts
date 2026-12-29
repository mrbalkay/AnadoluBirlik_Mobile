/** "Poliçem bunu karşılar mı?" — uygulama yanıt vermez; soru temsilciye mesaj ya da arama olarak gider. */
import type { PolicySummary } from '../api/types';

const TOPICS: Record<string, string[]> = {
  KSK: ['Cam kırılması', 'Dolu hasarı', 'Çekici ve yol yardımı', 'Yedek araç', 'Park halinde çarpılma', 'Anahtar kaybı'],
  TRF: ['Karşı aracın hasarı', 'Kendi aracımın hasarı', 'Yurt dışında geçerlilik'],
  DSK: ['Deprem dışı hasar', 'Eşyalarım', 'Hasar sonrası konaklama'],
  KNT: ['Su kaçağı', 'Hırsızlık', 'Komşuya verdiğim zarar', 'Cam kırılması', 'Elektronik eşya arızası'],
  TSS: ['Muayene ve tahlil', 'Ameliyat', 'Doğum', 'Diş tedavisi', 'Fizik tedavi', 'Hastane anlaşmalı mı?'],
  OSS: ['Muayene ve tahlil', 'Ameliyat', 'Doğum', 'Diş tedavisi', 'Check-up', 'Hastane anlaşmalı mı?'],
  SYH: ['Yurt dışında hastane', 'Bagaj kaybı', 'Uçuş iptali', 'Spor ve kayak'],
};
const GENERAL = ['Neleri karşılıyor?', 'Neleri karşılamıyor?', 'Muafiyet var mı?'];
export const topics = (code: string | undefined) => [...(TOPICS[code ?? ''] ?? []), ...GENERAL];

/** Temsilci hangi poliçe sorulduğunu ayrıca sormasın diye başına poliçe yazılır */
export function askText(p: Pick<PolicySummary, 'type' | 'subject' | 'policy_number'> | null, question: string): string {
  const q = question.trim();
  return p ? `Poliçem bunu karşılar mı? — ${[p.type, p.subject].filter(Boolean).join(' · ')} (poliçe no ${p.policy_number})\n${q}` : `Poliçem bunu karşılar mı?\n${q}`;
}
