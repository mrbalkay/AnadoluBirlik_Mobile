/** Seçilen alanın üstünde kalacak en az pay (etiketi görünsün) */
const ABOVE = 32;

/**
 * Yazı alanını altındaki payla birlikte görünür kılan kaydırma konumu; gerek yoksa `null`.
 * Ölçüler pencereye göredir; `top`/`height` görünür kaydırma alanıdır.
 */
export function revealOffset(m: { y: number; top: number; height: number; inputTop: number; inputHeight: number; below: number }): number | null {
  const hiddenBelow = m.inputTop + m.inputHeight + m.below - (m.top + m.height);
  const roomAbove = m.inputTop - ABOVE - m.top;
  // Alan üstten taşmışsa aşağı indir; alttan taşmışsa yukarı kaydır ama alanı üstten taşırma
  const move = roomAbove < 0 ? roomAbove : Math.min(Math.max(hiddenBelow, 0), roomAbove);
  const next = Math.max(0, m.y + move);
  return Math.abs(next - m.y) < 1 ? null : next;
}
