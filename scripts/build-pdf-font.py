#!/usr/bin/env python3
"""Kaza tutanağı PDF'inin yazı tipini üretir: src/utils/pdfFont.ts

Manrope (SIL OFL 1.1) Latin ve Türkçe harflere indirgenir, sıkıştırılıp ASCII85 yazılır.
PDF böylece düz metin olarak, internet ve yerel modül olmadan kurulur (src/utils/pdf.ts).
Çalıştırma: pip install fonttools && python3 scripts/build-pdf-font.py
"""
import base64, io, json, zlib
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'node_modules/@expo-google-fonts/manrope'
CHARS = ''.join(chr(c) for r in ((0x20, 0x7F), (0xA0, 0x180), (0x218, 0x21C)) for c in range(*r)) + '€₺“”‘’•–—…→'


def build(name: str) -> dict:
    font = TTFont(SRC / name / f'Manrope_{name}.ttf')
    o = subset.Options(layout_features=[], hinting=False, name_IDs=[], notdef_outline=True, glyph_names=False)
    s = subset.Subsetter(o)
    s.populate(text=CHARS)
    s.subset(font)
    buf = io.BytesIO()
    font.save(buf)
    raw = buf.getvalue()
    f = TTFont(io.BytesIO(raw))
    k = 1000 / f['head'].unitsPerEm
    order = f.getGlyphOrder()
    ids = {g: i for i, g in enumerate(order)}
    chars = sorted((c, ids[g]) for c, g in f.getBestCmap().items())
    h = f['head']
    return {
        'name': f'Manrope-{name[3:]}',
        'file': base64.a85encode(zlib.compress(raw, 9)).decode(),
        'length': len(raw),
        'chars': ''.join(chr(c) for c, _ in chars),
        'glyphs': [g for _, g in chars],
        'widths': [round(f['hmtx'][g][0] * k) for g in order],
        'bbox': [round(v * k) for v in (h.xMin, h.yMin, h.xMax, h.yMax)],
        'ascent': round(f['hhea'].ascent * k),
        'descent': round(f['hhea'].descent * k),
        'cap': round(f['OS/2'].sCapHeight * k),
    }


fonts = {'regular': build('400Regular'), 'bold': build('700Bold')}
out = ROOT / 'src/utils/pdfFont.ts'
out.write_text(
    '/** scripts/build-pdf-font.py üretir; elle değiştirmeyin. Manrope, SIL Open Font License 1.1. */\n'
    'export type PdfFont = { name: string; file: string; length: number; chars: string; glyphs: number[]; widths: number[]; bbox: number[]; ascent: number; descent: number; cap: number };\n'
    f'export const PDF_FONTS: Record<\'regular\' | \'bold\', PdfFont> = {json.dumps(fonts, ensure_ascii=False)};\n',
    encoding='utf-8',
)
print(out, out.stat().st_size, 'bayt')
