/**
 * Kaza tutanağının PDF'i — tek A4 sayfa. Bölüm numaraları ve metinler resmi formla aynıdır;
 * doldurulmayan alanlar elle yazılsın diye boş kalır. İmza ıslak atılır.
 * Yaralı ya da tek araçlı kazada aynı düzen "beyan formu" olur: resmî tutanak yerine geçmez.
 */
import { canAgree, upperPlate, type AccidentDraft } from './accident';
import { CAUSES, FIELDS, GROUPS, SKETCH_RATIO, ZONES, sketchEmpty, type Party, type PartyField, type Side, type Zone } from './crashReport';
import { A4, PdfPage, buildPdf, textWidth, wrap } from './pdf';

const M = 28;
const W = A4.w - 2 * M;
const ROW = 13.2;
const INK = '#111827';
const LABEL = '#4B5563';
const TONE: Record<Side, { head: string; text: string; soft: string }> = {
  a: { head: '#1F3D6E', text: '#FFFFFF', soft: '#EAF2FB' },
  b: { head: '#F2C200', text: '#111827', soft: '#FFF9DB' },
};
const trDate = (iso: string) => iso.split('-').reverse().join('.');

export const reportTitle = (d: Pick<AccidentDraft, 'injured' | 'has_other'>) => (canAgree(d) ? 'Maddi Hasarlı Trafik Kazası Tespit Tutanağı' : 'Trafik Kazası Beyan Formu');

/** Etiket + değer; sığmayan değer önce küçülür, sonra "…" ile kesilir */
function cell(p: PdfPage, x: number, y: number, w: number, h: number, label: string, value: string | undefined, fill?: string) {
  p.rect(x, y, w, h, { fill });
  const base = y + Math.min(h, ROW) / 2 + 2.4;
  p.text(x + 3, base, `${label}:`, { size: 6.4, color: LABEL });
  let v = value?.trim().replace(/\s+/g, ' ') ?? '';
  if (!v) return;
  const left = x + 6 + textWidth(`${label}:`, 6.4);
  const room = x + w - 3 - left;
  if (h > ROW * 1.5) {
    // İki satırlık alan: ilk satır etiketin yanından, ikincisi baştan
    const [first, ...rest] = wrap(v, 7, room, 'bold');
    p.text(left, base, first, { size: 7, font: 'bold' });
    const second = wrap(rest.join(' '), 7, w - 6, 'bold');
    if (second[0]) p.text(x + 3, base + ROW - 1.5, second.length > 1 ? `${second[0].slice(0, -1)}…` : second[0], { size: 7, font: 'bold' });
    return;
  }
  let size = 7.6;
  while (size > 5.4 && textWidth(v, size, 'bold') > room) size -= 0.2;
  while (v.length > 1 && textWidth(v, size, 'bold') > room) v = `${v.replace(/…$/, '').slice(0, -1)}…`;
  p.text(left, base, v, { size, font: 'bold' });
}

function badge(p: PdfPage, x: number, y: number, h: number, no: number | string) {
  p.rect(x, y, 13, h, { fill: INK });
  p.text(x, y + h / 2 + 2.6, String(no), { size: 7.4, font: 'bold', color: '#FFFFFF', align: 'center', width: 13 });
}

function heading(p: PdfPage, x: number, y: number, w: number, no: number, title: string, fill = '#F3F4F6') {
  p.rect(x, y, w, ROW, { fill });
  badge(p, x, y, ROW, no);
  p.text(x + 17, y + ROW / 2 + 2.6, title, { size: 7.4, font: 'bold' });
}

/** Sürücü, araç ve poliçe bölümleri (4–6); bittiği yeri döner */
function party(p: PdfPage, x: number, y: number, w: number, side: Side, data: Party): number {
  const tone = TONE[side];
  p.rect(x, y, w, ROW, { fill: tone.head });
  p.text(x, y + ROW / 2 + 2.8, `ARAÇ ${side.toUpperCase()}`, { size: 8, font: 'bold', color: tone.text, align: 'center', width: w });
  let at = y + ROW;
  (['driver', 'vehicle', 'policy'] as const).forEach((g, i) => {
    heading(p, x, at, w, 4 + i, GROUPS[g], tone.soft);
    at += ROW;
    for (const f of FIELDS.filter((q) => q.group === g)) {
      const h = f.id === 'address' ? ROW * 2 : ROW;
      const raw = data[f.id];
      cell(p, x, at, w, h, f.label, UPPER.includes(f.id) && raw ? upperPlate(raw) : raw, tone.soft);
      at += h;
    }
  });
  return at;
}
const UPPER: PartyField[] = ['plate', 'chassis', 'license'];

/** Orta sütun (7–8): oluş şekli, hız, fren izi ve Yeşil Kart */
function causes(p: PdfPage, x: number, y: number, w: number, end: number, d: AccidentDraft) {
  const BOX = 15;
  p.rect(x, y, w, ROW, { fill: '#F3F4F6' });
  p.rect(x, y, BOX, ROW, { fill: TONE.a.head });
  p.text(x, y + 9.4, 'A', { size: 8, font: 'bold', color: '#FFFFFF', align: 'center', width: BOX });
  p.rect(x + w - BOX, y, BOX, ROW, { fill: TONE.b.head });
  p.text(x + w - BOX, y + 9.4, 'B', { size: 8, font: 'bold', align: 'center', width: BOX });
  badge(p, x + BOX, y, ROW, 7);
  p.text(x + BOX + 13, y + 9, 'Uygun kutulara (x) koyun', { size: 6, font: 'bold', align: 'center', width: w - 2 * BOX - 13 });
  const tail = ROW * 7;
  const h = (end - y - ROW - tail) / CAUSES.length;
  CAUSES.forEach((c, i) => {
    const top = y + ROW + i * h;
    p.rect(x, top, w, h);
    p.rect(x, top, BOX, h);
    p.rect(x + w - BOX, top, BOX, h);
    const lines = wrap(c, 5.6, w - 2 * BOX - 6);
    lines.forEach((l, k) => p.text(x + BOX, top + h / 2 + 2 + (k - (lines.length - 1) / 2) * 6.2, l, { size: 5.6, align: 'center', width: w - 2 * BOX }));
    (['a', 'b'] as const).forEach((s) => {
      if (d.form.causes[s].includes(i)) p.text(s === 'a' ? x : x + w - BOX, top + h / 2 + 3.4, 'X', { size: 9.5, font: 'bold', align: 'center', width: BOX });
    });
  });
  let at = end - tail;
  const third = w / 3;
  for (const [unit, label] of [['km/sa.', 'Hız durumu'], ['m', 'Fren izi']]) {
    [unit, label, unit].forEach((t, i) => {
      p.rect(x + i * third, at, third, ROW);
      p.text(x + i * third, at + 9, i === 1 ? t : `......... ${t}`, { size: 6, align: 'center', width: third });
    });
    at += ROW;
  }
  heading(p, x, at, w, 8, 'Yeşil Kart (Green Card) varsa');
  at += ROW;
  for (const label of ['Yeşil Kart No', 'Ülke', 'Pasaport No']) {
    cell(p, x, at, w / 2, ROW, label, '');
    cell(p, x + w / 2, at, w / 2, ROW, label, '');
    at += ROW;
  }
  p.text(x, at + 8.6, 'Sol sütun Araç A, sağ sütun Araç B', { size: 5.4, color: LABEL, align: 'center', width: w });
  p.rect(x, at, w, ROW);
}

function car(p: PdfPage, cx: number, top: number, h: number, side: Side, zone: Zone | null | undefined) {
  const w = h * 0.46;
  const x = cx - w / 2;
  const at = (fx: number, fy: number): [number, number] => [x + fx * w, top + fy * h];
  const body = [at(0.2, 0), at(0.8, 0), at(0.96, 0.08), at(1, 0.2), at(1, 0.84), at(0.94, 0.96), at(0.8, 1), at(0.2, 1), at(0.06, 0.96), at(0, 0.84), at(0, 0.2), at(0.04, 0.08)];
  p.line(body, { close: true, fill: '#FFFFFF', width: 1 });
  p.line([at(0.14, 0.32), at(0.86, 0.32), at(0.78, 0.44), at(0.22, 0.44)], { close: true, fill: '#E5E7EB' });
  p.line([at(0.22, 0.74), at(0.78, 0.74), at(0.86, 0.84), at(0.14, 0.84)], { close: true, fill: '#E5E7EB' });
  p.text(cx - w, top + h * 0.6 + 2, side.toUpperCase(), { size: 11, font: 'bold', align: 'center', width: 2 * w });
  // Ok ortadan geldiği için yazılar sağa kayık durur
  p.text(cx + 7, top - 5, 'Ön', { size: 6, color: LABEL });
  p.text(cx + 7, top + h + 9, 'Arka', { size: 6, color: LABEL });
  if (!zone) return;
  const z = ZONES[zone];
  const [tx, ty] = at(z.x, z.y);
  const tail: [number, number] = [tx + z.dx * 17, ty + z.dy * 17];
  const side1: [number, number] = [tx + z.dx * 6 - z.dy * 3.6, ty + z.dy * 6 + z.dx * 3.6];
  const side2: [number, number] = [tx + z.dx * 6 + z.dy * 3.6, ty + z.dy * 6 - z.dx * 3.6];
  p.line([tail, [tx + z.dx * 5, ty + z.dy * 5]], { color: '#B42318', width: 2 });
  p.line([[tx, ty], side1, side2], { color: '#B42318', fill: '#B42318', close: true, width: 0.6 });
}

/** 9: darbe yeri */
function impact(p: PdfPage, x: number, y: number, w: number, h: number, d: AccidentDraft, a: Party) {
  heading(p, x, y, w, 9, 'Darbe alınan yer (ok ile)');
  p.rect(x, y + ROW, w, h - ROW);
  const top = y + ROW + 22;
  const tall = h - ROW - 46;
  if (d.has_other) {
    car(p, x + w * 0.27, top, tall, 'a', a.zone);
    car(p, x + w * 0.73, top, tall, 'b', d.form.b.zone);
  } else car(p, x + w / 2, top, tall, 'a', a.zone);
}

/** 10: kroki. Çizilmemişse kareli boş alan kalır */
function sketch(p: PdfPage, x: number, y: number, w: number, d: AccidentDraft): number {
  const h = w / SKETCH_RATIO;
  heading(p, x, y, w, 10, 'Çarpışma yerinin ve anının taslağı');
  const top = y + ROW;
  p.rect(x, top, w, h);
  for (let i = 1; i < 12; i++) p.line([[x + (i * w) / 12, top], [x + (i * w) / 12, top + h]], { color: '#D1D5DB', width: 0.4, dash: 2 });
  for (let i = 1; i < 8; i++) p.line([[x, top + (i * h) / 8], [x + w, top + (i * h) / 8]], { color: '#D1D5DB', width: 0.4, dash: 2 });
  const s = d.form.sketch;
  if (!sketchEmpty(s)) {
    for (const st of s.strokes) p.line(st.map(([px, py]) => [x + px * w, top + py * h]), { width: 1.3 });
    (['a', 'b'] as const).forEach((k) => {
      const m = s[k];
      if (!m) return;
      p.circle(x + m[0] * w, top + m[1] * h, 8, TONE[k].head);
      p.text(x + m[0] * w - 8, top + m[1] * h + 3.4, k.toUpperCase(), { size: 9.5, font: 'bold', color: TONE[k].text, align: 'center', width: 16 });
    });
  }
  return top + h;
}

/** 11: sürücü görüşü; sığması için yazı küçülür */
function view(p: PdfPage, x: number, y: number, w: number, h: number, side: Side, two: boolean, text: string | undefined) {
  heading(p, x, y, w, 11, two ? `Araç ${side.toUpperCase()} sürücüsünün görüşü` : 'Sürücünün görüşü', TONE[side].soft);
  p.rect(x, y + ROW, w, h - ROW);
  const v = text?.trim() ?? '';
  const LINE = 10;
  const rows = Math.floor((h - ROW) / LINE);
  if (!v) {
    for (let i = 1; i < rows; i++) p.line([[x, y + ROW + i * LINE], [x + w, y + ROW + i * LINE]], { color: '#D1D5DB', width: 0.4 });
    return;
  }
  let size = 7.6;
  while (size > 4.6 && wrap(v, size, w - 8).length * (size + 1.6) > h - ROW - 4) size -= 0.2;
  wrap(v, size, w - 8).forEach((l, i) => p.text(x + 4, y + ROW + 2 + (i + 1) * (size + 1.6) - 1.4, l, { size }));
}

function signature(p: PdfPage, x: number, y: number, w: number, h: number, label: string, name: string | undefined) {
  p.rect(x, y, w, h);
  badge(p, x, y, ROW, 12);
  p.text(x + 17, y + 9.2, label, { size: 7.4, font: 'bold' });
  if (name?.trim()) p.text(x + 17, y + 19, name.trim(), { size: 7, color: LABEL });
}

/** `a`: müşterinin yazdıkları + kayıtlı bilgileri (crashReport.withDefaults) */
export function crashReportPdf(d: AccidentDraft, a: Party): string {
  const p = new PdfPage();
  const two = d.has_other === true;
  const agreed = canAgree(d);
  const { b, witness } = d.form;

  p.text(M, 38, reportTitle(d).toLocaleUpperCase('tr-TR'), { size: 12.5, font: 'bold', align: 'center', width: W });
  const note = agreed
    ? 'Yalnız maddi hasarlı ve sürücülerin kazanın oluş şeklinde anlaştığı durumlarda doldurulur. İki nüsha yazdırılır, iki sürücü ikisini de ıslak imzalar; her tarafta bir nüsha kalır. Boş alanlar elle doldurulabilir. Tutanağı gerçeğe uygun düzenleyin.'
    : 'Sürücünün kendi beyanıdır; polis ya da jandarma tutanağının yerine geçmez. Boş alanlar elle doldurulabilir.';
  wrap(note, 6.6, W - 20).forEach((l, i) => p.text(M, 49 + i * 8, l, { size: 6.6, color: LABEL, align: 'center', width: W }));

  let y = 66;
  // 1–2: zaman ve yer
  heading(p, M, y, 150, 1, 'Kaza tarihi ve saati');
  p.rect(M, y + ROW, 150, ROW);
  p.text(M + 6, y + ROW + 9.4, [d.date ? trDate(d.date) : '', d.time].filter(Boolean).join('   '), { size: 8.4, font: 'bold' });
  const px = M + 156;
  const pw = W - 156;
  heading(p, px, y, pw, 2, 'Kaza yeri (il, ilçe, mahalle, cadde, sokak)');
  p.rect(px, y + ROW, pw, ROW);
  const place = [d.place.trim(), d.lat !== null && d.lng !== null ? `(${d.lat.toFixed(5)}, ${d.lng.toFixed(5)})` : ''].filter(Boolean).join(' ');
  let ps = 8;
  while (ps > 4.8 && textWidth(place, ps, 'bold') > pw - 10) ps -= 0.2;
  p.text(px + 5, y + ROW + 9.2, wrap(place, ps, pw - 10, 'bold')[0] ?? '', { size: ps, font: 'bold' });
  y += 2 * ROW + 5;

  // 3: tanık
  heading(p, M, y, W, 3, 'Görgü tanığı');
  y += ROW;
  cell(p, M, y, 160, ROW, 'Adı Soyadı', witness.name);
  cell(p, M + 160, y, W - 290, ROW, 'Adresi', witness.address);
  cell(p, M + W - 130, y, 130, ROW, 'Tel No', witness.phone);
  y += ROW + 5;

  if (two) {
    const side = 196;
    const end = party(p, M, y, side, 'a', a);
    party(p, M + W - side, y, side, 'b', b);
    causes(p, M + side, y, W - 2 * side, end, d);
    y = end + 5;
    const sw = 254;
    const bottom = sketch(p, M, y, sw, d);
    impact(p, M + sw, y, W - sw, bottom - y, d, a);
    y = bottom + 5;
  } else {
    const left = 268;
    const end = party(p, M, y, left, 'a', a);
    const bottom = sketch(p, M + left, y, W - left, d);
    impact(p, M + left, bottom, W - left, end - bottom, d, a);
    y = end + 5;
  }

  // 11–12: görüş ve imza sayfanın altına yaslanır
  const SIGN = 58;
  const foot = A4.h - 30;
  const vh = Math.min(foot - SIGN - y - 4, two ? 90 : 220);
  if (two) {
    view(p, M, y, W / 2, vh, 'a', true, a.view);
    view(p, M + W / 2, y, W / 2, vh, 'b', true, b.view);
  } else view(p, M, y, W, vh, 'a', false, a.view);
  y += vh;
  if (agreed) {
    signature(p, M, y, W / 2, SIGN, 'Araç A sürücüsünün imzası', a.name);
    signature(p, M + W / 2, y, W / 2, SIGN, 'Araç B sürücüsünün imzası', b.name);
  } else signature(p, M, y, W, SIGN, 'Beyan eden sürücünün imzası', a.name);

  p.text(M, A4.h - 18, 'Sürücü tarafından telefonda hazırlanmıştır. Hasar ihbarı poliçeyi düzenleyen sigorta şirketine yapılır.', { size: 6, color: LABEL, align: 'center', width: W });
  return buildPdf([p], reportTitle(d));
}
