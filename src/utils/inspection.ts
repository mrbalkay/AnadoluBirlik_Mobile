/**
 * Araç muayene tarihi tahmini — CRM'deki kuralın aynısı: ilk muayene model yılı + 3,
 * sonra 2 yılda bir (ay bilinmediği için 1 Temmuz). Gerçek tarih bilinmiyorsa gösterilir.
 */
export function estimateInspection(modelYear: number, now = new Date()): string {
  let y = modelYear + 3;
  while (Date.UTC(y, 6, 1) < Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) y += 2;
  return `${y}-07-01`;
}
