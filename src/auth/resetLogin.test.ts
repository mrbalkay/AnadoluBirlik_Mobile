import { resetLoginProblem } from './resetLogin';

test.each(['ali@ornek.com', ' ALI.veli+1@ornek.com.tr ', '0532 123 45 67', '+90 532 123 45 67', '5321234567'])('%s kabul edilir', (v) => {
  expect(resetLoginProblem(v)).toBeNull();
});

test.each(['', '   ', 'ali', 'ali@', 'ali@ornek', 'ali veli@ornek.com', '0312 354 64 50', '532 123'])('"%s" düzeltme ister', (v) => {
  expect(resetLoginProblem(v)).toEqual(expect.any(String));
});
