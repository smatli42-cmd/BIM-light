// Text DXF → záznamy: soubor je seznam dvojic řádků „kód skupiny“ a „hodnota“; skupina 0 začíná nový záznam.
import { tooBig } from './decode.ts';
import { DXF_LIMITS, DxfError, type Pair, type Rec } from './types.ts';

/** `\U+XXXX` v hodnotách (starší soubory tak píšou znaky mimo kódovou stránku). */
const unescape = (v: string): string =>
  v.includes('\\U+')
    ? v.replace(/\\U\+([0-9a-f]{4})/gi, (_, h: string) => String.fromCharCode(parseInt(h, 16)))
    : v;

/** Projde dvojice souboru; poškozený řádek kódu = chyba s číslem řádku. */
export function eachPair(text: string, use: (p: Pair) => void) {
  if (text.length > DXF_LIMITS.size) tooBig(text.length);
  let at = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  let line = 0;
  const next = (): string | null => {
    if (at >= text.length) return null;
    let end = text.indexOf('\n', at);
    if (end < 0) end = text.length;
    const s = text.slice(at, end > at && text[end - 1] === '\r' ? end - 1 : end);
    at = end + 1;
    line++;
    return s;
  };
  for (;;) {
    const c = next();
    if (c === null) return;
    const code = c.trim();
    // Prázdné řádky na konci souboru nevadí.
    if (!code && !text.slice(at).trim()) return;
    if (!/^-?\d{1,4}$/.test(code)) {
      if (line === 1) throw new DxfError('Soubor není textový výkres DXF.');
      throw new DxfError(`Soubor DXF je poškozený (řádek ${line}: „${code.slice(0, 20)}“ není kód skupiny).`);
    }
    const v = next();
    if (v === null) return;
    if (code !== '999') use([Number(code), unescape(v)]);
  }
}

/** Záznam, ke kterému patří následující VERTEX / ATTRIB až po SEQEND. */
const isParent = (r: Rec) =>
  r.type === 'POLYLINE' || (r.type === 'INSERT' && r.pairs.some(([c, v]) => c === 66 && v.trim() === '1'));

/** Sekce, které kresbu nenesou, se přeskočí (OBJECTS bývá největší část souboru). */
const USED = new Set(['HEADER', 'TABLES', 'BLOCKS', 'ENTITIES']);

export interface DxfSections {
  readonly header: readonly Pair[];
  readonly records: Readonly<Record<string, readonly Rec[]>>;
  readonly truncated: boolean;
}

/** Rozdělí soubor na sekce a záznamy. */
export function readSections(text: string): DxfSections {
  const header: Pair[] = [];
  const records: Record<string, Rec[]> = { TABLES: [], BLOCKS: [], ENTITIES: [] };
  let section: string | null = null;
  let opening = false;
  let any = false;
  let eof = false;
  let parent: Rec | null = null;
  let cur: Rec | null = null;
  const start = (type: string) => {
    cur = null;
    if (type === 'SECTION') return void ((opening = true), (any = true), (section = null));
    if (type === 'ENDSEC') return void ((section = null), (parent = null));
    if (type === 'EOF') return void (eof = true);
    const list = section ? records[section] : undefined;
    if (!list) return;
    if (type === 'SEQEND') return void (parent = null);
    const child = type === 'VERTEX' || type === 'ATTRIB';
    cur = { type, pairs: [], children: [] };
    if (parent && !child) parent = null;
    if (child) parent?.children.push(cur);
    else list.push(cur);
  };
  eachPair(text, ([code, value]) => {
    if (eof) return;
    if (code === 0) {
      const last = cur;
      if (last && isParent(last)) parent = last;
      return start(value.trim().toUpperCase());
    }
    if (opening && code === 2) {
      opening = false;
      const name = value.trim().toUpperCase();
      section = USED.has(name) ? name : null;
      return;
    }
    if (section === 'HEADER') header.push([code, value]);
    else cur?.pairs.push([code, value]);
  });
  if (!any) throw new DxfError('Soubor není textový výkres DXF (chybí sekce).');
  return { header, records, truncated: !eof };
}
