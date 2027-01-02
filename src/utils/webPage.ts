/**
 * Site sayfasını uygulamanın kendi yazılarıyla göstermek için bölümlere ayırır (saf, testli).
 * Yalnız <main> okunur; menü, form, görsel ve betik alınmaz. Tanınmayan etiketin YAZISI atılmaz,
 * düz paragraf olur: sözleşme metninde eksik cümle kalmamalı.
 */
export type Run = { text: string; bold?: boolean; href?: string };
export type Block =
  | { type: 'h'; level: 1 | 2 | 3; text: string }
  | { type: 'p'; runs: Run[] }
  | { type: 'li'; runs: Run[]; n?: number }
  | { type: 'row'; label: string; runs: Run[] };

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', middot: '·', bull: '•', copy: '©' };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] !== '#') return NAMED[e.toLowerCase()] ?? m;
    const code = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });

const DROP = new Set(['script', 'style', 'svg', 'form', 'nav', 'aside', 'noscript', 'iframe', 'button', 'template']);
/** Sitenin yalnız süs olan parçaları: üst etiket, sayaçlar, "teklif al" çağrısı, logo kartı */
const DECOR = /(^|[\s_-])(badge|stats-banner|cta-section|about-intro__visual)($|[\s_-])/;
const VOID = new Set(['br', 'hr', 'img', 'input', 'meta', 'link', 'source', 'wbr']);
const INLINE = new Set(['a', 'b', 'strong', 'em', 'i', 'u', 'span', 'code', 'small', 'sup', 'sub', 'mark', 'abbr', 'time', 'br', 'wbr', 'img', 'font']);

const attr = (a: string, name: string) => {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(a);
  return m ? decode(m[1] ?? m[2] ?? '') : '';
};

function tidy(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const r of runs) {
    const last = out[out.length - 1];
    let text = r.text.replace(/[ \t\r\f\v]+/g, ' ');
    if (!last || /[\s]$/.test(last.text)) text = text.replace(/^ +/, '');
    if (!text) continue;
    if (last && !!last.bold === !!r.bold && last.href === r.href) last.text += text;
    else out.push({ ...r, text });
  }
  for (const r of out) r.text = r.text.replace(/ *\n */g, '\n');
  if (out.length) out[0].text = out[0].text.replace(/^\s+/, '');
  while (out.length) {
    const l = out[out.length - 1];
    l.text = l.text.replace(/\s+$/, '');
    if (l.text) break;
    out.pop();
  }
  return out;
}

export const plain = (runs: Run[]) => runs.map((r) => r.text).join('');

export function parsePage(html: string, base: string): Block[] {
  const main = /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(html)?.[1];
  if (!main) return [];
  const blocks: Block[] = [];
  const lists: { ordered: boolean; n: number }[] = [];
  let ctx = 'p';
  let runs: Run[] = [];
  let bold = 0;
  let href: string | undefined;
  let term = '';
  let skip: { tag: string; depth: number } | null = null;

  const flush = () => {
    const r = tidy(runs);
    runs = [];
    if (!r.length) return;
    const text = plain(r).replace(/\n/g, ' ');
    if (/^h[1-6]$/.test(ctx)) blocks.push({ type: 'h', level: ctx === 'h1' ? 1 : ctx === 'h2' ? 2 : 3, text });
    else if (ctx === 'dt') term = text;
    else if (ctx === 'dd') {
      blocks.push({ type: 'row', label: term, runs: r });
      term = '';
    } else if (ctx === 'li') {
      const l = lists[lists.length - 1];
      blocks.push(l?.ordered ? { type: 'li', runs: r, n: ++l.n } : { type: 'li', runs: r });
    } else blocks.push({ type: 'p', runs: r });
  };

  const re = /<!--[\s\S]*?-->|<(\/?)([a-z][a-z0-9]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+|<)/gi;
  for (let m = re.exec(main); m; m = re.exec(main)) {
    const [, close, name, attrs = '', text] = m;
    if (text !== undefined) {
      if (!skip) runs.push({ text: decode(text.replace(/\s+/g, ' ')), ...(bold > 0 && { bold: true }), ...(href && { href }) });
      continue;
    }
    if (!name) continue;
    const tag = name.toLowerCase();
    if (skip) {
      if (tag === skip.tag) skip.depth += close ? -1 : 1;
      if (skip.depth === 0) skip = null;
      continue;
    }
    if (!close && !VOID.has(tag) && (DROP.has(tag) || DECOR.test(attr(attrs, 'class')))) {
      if (!INLINE.has(tag)) flush();
      skip = { tag, depth: 1 };
      continue;
    }
    if (tag === 'br') {
      runs.push({ text: '\n' });
      continue;
    }
    if (INLINE.has(tag)) {
      if (tag === 'b' || tag === 'strong') bold = Math.max(0, bold + (close ? -1 : 1));
      if (tag === 'a') href = close ? undefined : absolute(attr(attrs, 'href'), base);
      continue;
    }
    flush();
    if (tag === 'ul' || tag === 'ol') {
      if (close) lists.pop();
      else lists.push({ ordered: tag === 'ol', n: 0 });
    }
    // Site bazı maddeleri <li> yerine "highlight" kutusuyla yazıyor
    const highlight = tag === 'div' && /(^|\s)about-intro__highlight($|\s)/.test(attr(attrs, 'class'));
    if (!close) ctx = /^(h[1-6]|li|dt|dd)$/.test(tag) ? tag : highlight ? 'li' : tag === 'div' && ctx === 'li' ? 'li' : 'p';
    else if (tag !== 'div' || ctx !== 'li') ctx = 'p';
  }
  flush();
  return blocks;
}

/** Yalnız web, telefon ve e-posta bağlantıları; sayfa içi (#…) bağlantılar düz yazı kalır */
export function absolute(href: string, base: string): string | undefined {
  const h = href.trim();
  if (/^(https?:\/\/|tel:|mailto:)/i.test(h)) return h;
  if (!h || h.startsWith('#') || /^[a-z][a-z0-9+.-]*:/i.test(h)) return undefined;
  const origin = /^https?:\/\/[^/]+/i.exec(base)?.[0] ?? '';
  if (h.startsWith('//')) return `https:${h}`;
  return h.startsWith('/') ? origin + h : `${origin}/${h}`;
}

/** Sayfa gelmemiş ya da site bozuk yanıt vermiş olabilir: birkaç cümleden kısa sonuç geçersizdir */
export const looksComplete = (b: Block[]) => b.some((x) => x.type === 'h') && b.reduce((n, x) => n + (x.type === 'h' ? 0 : plain(x.runs).length), 0) > 400;

export async function fetchPage(url: string, ms = 15_000): Promise<Block[]> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctl.signal, headers: { Accept: 'text/html' } });
    if (!res.ok) throw new Error(`Sayfa açılamadı (${res.status}).`);
    const blocks = parsePage(await res.text(), url);
    if (!looksComplete(blocks)) throw new Error('Sayfanın metni okunamadı.');
    return blocks;
  } catch (e) {
    throw e instanceof Error && /^(Sayfa|Sayfanın) /.test(e.message) ? e : new Error('Sayfa yüklenemedi. İnternet bağlantınızı kontrol edin.');
  } finally {
    clearTimeout(t);
  }
}
