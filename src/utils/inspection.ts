/**
 * Araç muayene tarihi tahmini — CRM'deki kuralın aynısı: ilk muayene model yılı + 3,
 * sonra 2 yılda bir (yıl ortası varsayılır). Gerçek tarih bilinmiyorsa gösterilir.
 */
export function estimateInspection(modelYear: number, now = new Date()): string {
  let y = modelYear + 3;
  while (Date.UTC(y, 5, 30) < Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) y += 2;
  return `${y}-06-30`;
}
