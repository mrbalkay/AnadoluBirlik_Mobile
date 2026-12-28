/**
 * Küçük PDF yazıcısı — yazı, çizgi, kutu ve serbest çizim. Yerel modül ve internet istemez.
 * Dosya baştan sona ASCII'dir (yazı tipi ASCII85), bu yüzden dizge olarak yazılabilir.
 * Koordinatlar punto, başlangıç SOL ÜST köşe; A4 = 595 × 842.
 */
import { PDF_FONTS } from './pdfFont';

export type FontId = 'regular' | 'bold';
export const A4 = { w: 595, h: 842 };

const GLYPH = Object.fromEntries(
  (['regular', 'bold'] as const).map((id) => {
    const f = PDF_FONTS[id];
    return [id, new Map([...f.chars].map((c, i) => [c, f.glyphs[i]]))];
  }),
) as Record<FontId, Map<string, number>>;

/** Yazı tipinde olmayan harf: aksansız karşılığı, o da yoksa soru işareti */
function glyphs(font: FontId, text: string): number[] {
  const m = GLYPH[font];
  const out: number[] = [];
  for (const ch of text.replace(/\s/g, ' ')) {
    const g = m.get(ch) ?? m.get(ch.normalize('NFKD').charAt(0)) ?? m.get('?');
    if (g !== undefined) out.push(g);
  }
  return out;
}

export const textWidth = (text: string, size: number, font: FontId = 'regular') => (glyphs(font, text).reduce((w, g) => w + PDF_FONTS[font].widths[g], 0) * size) / 1000;

/** Sözcük sözcük satırlara böler; sığmayan uzun sözcük harften bölünür */
export function wrap(text: string, size: number, width: number, font: FontId = 'regular'): string[] {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    let cur = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = cur ? `${cur} ${word}` : word;
      if (textWidth(next, size, font) <= width) {
        cur = next;
        continue;
      }
      if (cur) lines.push(cur);
      cur = '';
      for (const ch of word) {
        if (cur && textWidth(cur + ch, size, font) > width) {
          lines.push(cur);
          cur = '';
        }
        cur += ch;
      }
    }
    lines.push(cur);
  }
  return lines;
}

const n = (v: number) => String(Math.round(v * 100) / 100);
const rgb = (hex: string) => [1, 3, 5].map((i) => n(parseInt(hex.slice(i, i + 2), 16) / 255)).join(' ');
const hex4 = (v: number) => v.toString(16).padStart(4, '0');

export type TextOpts = { size?: number; font?: FontId; color?: string; align?: 'left' | 'center' | 'right'; width?: number };

export class PdfPage {
  private ops: string[] = [];

  /** `y`: satırın taban çizgisi */
  text(x: number, y: number, text: string, { size = 8, font = 'regular', color = '#111827', align = 'left', width = 0 }: TextOpts = {}) {
    const g = glyphs(font, text);
    if (!g.length) return;
    const slack = align === 'left' ? 0 : width - textWidth(text, size, font);
    const left = x + (align === 'center' ? slack / 2 : slack);
    this.ops.push(`BT /${font === 'bold' ? 'F2' : 'F1'} ${n(size)} Tf ${rgb(color)} rg ${n(left)} ${n(A4.h - y)} Td <${g.map(hex4).join('')}> Tj ET`);
  }

  rect(x: number, y: number, w: number, h: number, { fill, stroke = '#111827', line = 0.6 }: { fill?: string; stroke?: string | null; line?: number } = {}) {
    const paint = fill ? (stroke ? 'B' : 'f') : 'S';
    this.ops.push(`${fill ? `${rgb(fill)} rg ` : ''}${stroke ? `${rgb(stroke)} RG ${n(line)} w ` : ''}[] 0 d ${n(x)} ${n(A4.h - y - h)} ${n(w)} ${n(h)} re ${paint}`);
  }

  line(points: [number, number][], { color = '#111827', width = 0.6, dash = 0, close = false, fill }: { color?: string; width?: number; dash?: number; close?: boolean; fill?: string } = {}) {
    if (!points.length) return;
    const [first, ...rest] = points.length === 1 ? [points[0], points[0]] : points;
    const path = `${n(first[0])} ${n(A4.h - first[1])} m ${rest.map((p) => `${n(p[0])} ${n(A4.h - p[1])} l`).join(' ')}`;
    this.ops.push(`${fill ? `${rgb(fill)} rg ` : ''}${rgb(color)} RG ${n(width)} w 1 J 1 j ${dash ? `[${dash} ${dash}] 0 d` : '[] 0 d'} ${path} ${close ? (fill ? 'b' : 's') : 'S'}`);
  }

  circle(cx: number, cy: number, r: number, fill: string) {
    const k = r * 0.5523;
    const y = A4.h - cy;
    const c = (...v: number[]) => `${v.map(n).join(' ')} c`;
    this.ops.push(
      `${rgb(fill)} rg ${n(cx + r)} ${n(y)} m ${c(cx + r, y + k, cx + k, y + r, cx, y + r)} ${c(cx - k, y + r, cx - r, y + k, cx - r, y)} ${c(cx - r, y - k, cx - k, y - r, cx, y - r)} ${c(cx + k, y - r, cx + r, y - k, cx + r, y)} f`,
    );
  }

  content = () => this.ops.join('\n');
}

const stream = (dict: string, body: string) => `<< ${dict} /Length ${body.length} >>\nstream\n${body}\nendstream`;
/** Belge bilgisindeki metin: UTF-16BE, onaltılık */
const info = (s: string) => `<feff${[...s].map((c) => hex4(c.charCodeAt(0))).join('')}>`;

function fontObjects(id: FontId, first: number): string[] {
  const f = PDF_FONTS[id];
  const name = `ABMOBL+${f.name}`;
  const chars = [...f.chars];
  const blocks: string[] = [];
  for (let i = 0; i < chars.length; i += 100) {
    const part = chars.slice(i, i + 100);
    blocks.push(`${part.length} beginbfchar\n${part.map((c, j) => `<${hex4(f.glyphs[i + j])}> <${hex4(c.charCodeAt(0))}>`).join('\n')}\nendbfchar`);
  }
  const cmap = `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <ffff>\nendcodespacerange\n${blocks.join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`;
  return [
    `<< /Type /Font /Subtype /Type0 /BaseFont /${name} /Encoding /Identity-H /DescendantFonts [${first + 1} 0 R] /ToUnicode ${first + 4} 0 R >>`,
    `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${first + 2} 0 R /CIDToGIDMap /Identity /DW 600 /W [0 [${f.widths.join(' ')}]] >>`,
    `<< /Type /FontDescriptor /FontName /${name} /Flags 32 /FontBBox [${f.bbox.join(' ')}] /ItalicAngle 0 /Ascent ${f.ascent} /Descent ${f.descent} /CapHeight ${f.cap} /StemV ${id === 'bold' ? 140 : 80} /FontFile2 ${first + 3} 0 R >>`,
    stream(`/Filter [/ASCII85Decode /FlateDecode] /Length1 ${f.length}`, `${f.file}~>`),
    stream('', cmap),
  ];
}

export function buildPdf(pages: PdfPage[], title: string): string {
  // 1 katalog, 2 sayfa ağacı, 3 bilgi, 4-8 normal, 9-13 kalın, sonra sayfa + içerik çiftleri
  const kids = pages.map((_, i) => `${14 + i * 2} 0 R`).join(' ');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R /Lang (tr-TR) /ViewerPreferences << /DisplayDocTitle true >> >>',
    `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`,
    `<< /Title ${info(title)} >>`,
    ...fontObjects('regular', 4),
    ...fontObjects('bold', 9),
    ...pages.flatMap((p, i) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] /Resources << /Font << /F1 4 0 R /F2 9 0 R >> >> /Contents ${15 + i * 2} 0 R >>`,
      stream('', p.content()),
    ]),
  ];
  let out = '%PDF-1.5\n';
  const at = objects.map((o, i) => {
    const pos = out.length;
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return pos;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`;
  return `${out}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
}
