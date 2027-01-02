// Malý převodník markdownu nápovědy na bloky (návrh nápovědy 6.3). Umí jen to, co stránky potřebují:
// hlavičku `---`, nadpisy, odstavce, odrážky, číslované seznamy, tabulky, citace a vložené generované
// části `<!-- generuje: prikazy Stěna, Typ stěny -->`. Žádné HTML se nevkládá (bezpečné vykreslení).

export type Inline =
  | { readonly t: 'text'; readonly v: string }
  | { readonly t: 'b'; readonly v: string }
  | { readonly t: 'i'; readonly v: string }
  | { readonly t: 'code'; readonly v: string }
  | { readonly t: 'link'; readonly v: string; readonly href: string };

export type Block =
  | { readonly t: 'h'; readonly level: number; readonly v: Inline[]; readonly id: string }
  | { readonly t: 'p'; readonly v: Inline[] }
  | { readonly t: 'quote'; readonly v: Inline[] }
  | { readonly t: 'ul' | 'ol'; readonly items: Inline[][] }
  | { readonly t: 'table'; readonly head: Inline[][]; readonly rows: Inline[][][] }
  | { readonly t: 'gen'; readonly what: string; readonly args: string[] };

export type FrontMatter = Readonly<Record<string, string | string[]>>;

/** Hlavička stránky: `klíč: hodnota` nebo `klíč: [a, b]`; vrací i zbytek textu. */
export function splitFrontMatter(src: string): { meta: FrontMatter; body: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(src);
  if (!m) return { meta: {}, body: src };
  const meta: Record<string, string | string[]> = {};
  for (const line of (m[1] ?? '').split(/\r?\n/)) {
    const kv = /^([\w-]+):\s*(.*?)\s*(#.*)?$/.exec(line);
    if (!kv?.[1]) continue;
    const v = kv[2] ?? '';
    meta[kv[1]] = v.startsWith('[')
      ? v
          .slice(1, -1)
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean)
      : v;
  }
  return { meta, body: src.slice(m[0].length) };
}

// Kurzíva začíná a končí u slova a zvenku se nedotýká písmen ani číslic, aby násobení (2 * 3, 2*3*4)
// a osamocená hvězdička zůstaly textem.
const INLINE =
  /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|(?<![*\p{L}\p{N}])\*(?![\s*])((?:`[^`]+`|\*\*[^*]+\*\*|[^*`])+)(?<!\s)\*(?![*\p{L}\p{N}])/gu;

/** Řádkové formátování: **tučně**, *kurzíva* (i s kódem a tučným uvnitř), `kód`, [odkaz](cíl). */
export function inline(text: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push({ t: 'text', v: text.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ t: 'b', v: m[1] });
    else if (m[2] !== undefined) out.push({ t: 'code', v: m[2] });
    else if (m[5] !== undefined)
      for (const x of inline(m[5])) out.push(x.t === 'text' ? { t: 'i', v: x.v } : x);
    else out.push({ t: 'link', v: m[3] ?? '', href: m[4] ?? '' });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ t: 'text', v: text.slice(last) });
  return out;
}

/** Kotva nadpisu (pro odkaz `napoveda:steny#metody`). */
export const anchor = (s: string): string =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => inline(c.trim()));

function takeWhile(lines: string[], i: number, ok: (l: string) => boolean): [string[], number] {
  const out: string[] = [];
  while (i < lines.length && ok(lines[i] ?? '')) out.push(lines[i++] ?? '');
  return [out, i];
}

const LIST_UL = /^\s*[-*]\s+/;
const LIST_OL = /^\s*\d+\.\s+/;
const SPECIAL = /^(#{1,4}\s|\||>|<!--|\s*[-*]\s|\s*\d+\.\s)/;

/** Rozdělí text stránky na bloky. */
export function parseMarkdown(body: string): Block[] {
  const lines = body.split(/\r?\n/);
  const out: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? '';
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    const gen = /^<!--\s*generuje:\s*(\w+)\s*(.*?)\s*-->$/.exec(line.trim());
    let take: string[];
    if (!line.trim()) i++;
    else if (h) {
      out.push({ t: 'h', level: h[1]?.length ?? 1, v: inline(h[2] ?? ''), id: anchor(h[2] ?? '') });
      i++;
    } else if (gen) {
      const args = (gen[2] ?? '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
      out.push({ t: 'gen', what: gen[1] ?? '', args });
      i++;
    } else if (line.startsWith('|')) {
      [take, i] = takeWhile(lines, i, (l) => l.startsWith('|'));
      const rows = take.filter((l) => !/^\|[\s:|-]+\|$/.test(l.trim())).map(cells);
      out.push({ t: 'table', head: rows[0] ?? [], rows: rows.slice(1) });
    } else if (line.startsWith('>')) {
      [take, i] = takeWhile(lines, i, (l) => l.startsWith('>'));
      out.push({ t: 'quote', v: inline(take.map((l) => l.replace(/^>\s?/, '')).join(' ')) });
    } else if (LIST_UL.test(line) || LIST_OL.test(line)) {
      const re = LIST_UL.test(line) ? LIST_UL : LIST_OL;
      [take, i] = takeWhile(lines, i, (l) => re.test(l) || /^\s{2,}\S/.test(l));
      const items: string[] = [];
      for (const l of take)
        if (re.test(l)) items.push(l.replace(re, ''));
        else items[items.length - 1] += ` ${l.trim()}`;
      out.push({ t: re === LIST_UL ? 'ul' : 'ol', items: items.map(inline) });
    } else {
      [take, i] = takeWhile(lines, i, (l) => !!l.trim() && !SPECIAL.test(l));
      if (!take.length) take = [lines[i++] ?? ''];
      out.push({ t: 'p', v: inline(take.join(' ')) });
    }
  }
  return out;
}

/** Prostý text stránky (pro hledání). */
export const plainText = (blocks: readonly Block[]): string =>
  blocks
    .flatMap((b) => {
      if (b.t === 'h' || b.t === 'p' || b.t === 'quote') return [b.v];
      if (b.t === 'ul' || b.t === 'ol') return b.items;
      if (b.t === 'table') return [...b.head, ...b.rows.flat()];
      return [];
    })
    .map((v) => v.map((x) => x.v).join(''))
    .join(' ');
