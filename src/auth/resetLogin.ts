/** Şifre sıfırlama kutusuna yazılan e-posta ya da cep telefonu gönderilebilir mi? Sorun yoksa null. */
export function resetLoginProblem(value: string): string | null {
  const v = value.trim();
  if (!v) return 'E-posta adresinizi yazın.';
  if (v.includes('@') || /[a-zçğıöşü]/i.test(v)) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? null : 'E-posta adresini eksiksiz yazın. Örnek: ornek@eposta.com';
  }
  // CRM ile aynı kural: 5XX… (başında 0 ya da +90 olabilir)
  return /^(90|0)?5\d{9}$/.test(v.replace(/\D/g, '')) ? null : 'Cep telefonunu eksiksiz yazın. Örnek: 0532 123 45 67';
}
