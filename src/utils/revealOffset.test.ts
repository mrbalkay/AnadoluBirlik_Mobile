import { revealOffset } from './revealOffset';

const base = { y: 0, top: 0, height: 560, inputHeight: 52, below: 96 };

test('klavyenin altında kalan alan, altındaki düğmeyle birlikte görünür olur', () => {
  // alan 600–652; 96 pay ile alt sınır 748 → 188 kaydırılır
  expect(revealOffset({ ...base, inputTop: 600 })).toBe(188);
});

test('zaten görünen alan için kaydırma yapılmaz', () => {
  expect(revealOffset({ ...base, inputTop: 200 })).toBeNull();
});

test('yer darsa önce alanın kendisi görünür kalır', () => {
  expect(revealOffset({ ...base, height: 120, inputTop: 100 })).toBe(68);
});

test('üstten taşan alan geri indirilir, başın üstüne çıkılmaz', () => {
  expect(revealOffset({ ...base, y: 300, inputTop: -50 })).toBe(218);
  expect(revealOffset({ ...base, y: 40, inputTop: -50 })).toBe(0);
});
