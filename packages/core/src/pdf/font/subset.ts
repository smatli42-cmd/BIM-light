// Písmo TrueType jen s použitými glyfy: čísla glyfů zůstávají, nepoužité jsou prázdné, na konec přibydou znaky
// složené z jiných („…“ ze tří teček). Bez tabulek pro vyhledání znaků – ty má PDF u sebe.
import { components, isComposite } from './outline.ts';
import { table, type TrueType } from './truetype.ts';

/** Znak, který písmo nemá, složený z jiných glyfů vedle sebe. */
export interface MadeGlyph {
  readonly parts: readonly { readonly glyph: number; readonly dx: number }[];
  readonly advance: number;
}

const COPIED = ['cvt ', 'fpgm', 'prep'];

const bytesOf = (v: DataView) => new Uint8Array(v.buffer, v.byteOffset, v.byteLength).slice();
const viewOf = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

/** Použité glyfy i s částmi, ze kterých se skládají. */
function closure(font: TrueType, used: Iterable<number>): Set<number> {
  const out = new Set<number>([0]);
  const add = (g: number) => {
    if (out.has(g)) return;
    out.add(g);
    const v = font.outline(g);
    if (isComposite(v)) components(v).forEach((c) => add(c.glyph));
  };
  for (const g of used) add(g);
  return out;
}

/** Levý okraj obrysu složeného glyfu; prohlížeče podle něj znak posouvají, musí sedět s obrysem. */
function madeLeft(font: TrueType, made: MadeGlyph): number {
  const parts = made.parts.filter((p) => font.outline(p.glyph).byteLength > 0);
  return parts.length ? Math.min(...parts.map((p) => font.outline(p.glyph).getInt16(2) + p.dx)) : 0;
}

/** Data složeného glyfu: části s vodorovným posunem a společný obdélník. */
function madeOutline(font: TrueType, made: MadeGlyph): Uint8Array {
  const parts = made.parts.filter((p) => font.outline(p.glyph).byteLength > 0);
  if (!parts.length) return new Uint8Array(0);
  const b = new Uint8Array(10 + parts.length * 8);
  const v = viewOf(b);
  const box = [Infinity, Infinity, -Infinity, -Infinity] as [number, number, number, number];
  parts.forEach((p, i) => {
    const o = font.outline(p.glyph);
    box[0] = Math.min(box[0], o.getInt16(2) + p.dx);
    box[1] = Math.min(box[1], o.getInt16(4));
    box[2] = Math.max(box[2], o.getInt16(6) + p.dx);
    box[3] = Math.max(box[3], o.getInt16(8));
    const at = 10 + i * 8;
    v.setUint16(at, 0x0003 | (i < parts.length - 1 ? 0x20 : 0));
    v.setUint16(at + 2, p.glyph);
    v.setInt16(at + 4, p.dx);
  });
  v.setInt16(0, -1);
  box.forEach((x, i) => v.setInt16(2 + i * 2, x));
  return b;
}

function glyphTables(font: TrueType, used: Iterable<number>, made: readonly MadeGlyph[]) {
  const keep = closure(font, [...used, ...made.flatMap((x) => x.parts.map((p) => p.glyph))]);
  const total = font.glyphs + made.length;
  const loca = new Uint8Array((total + 1) * 4);
  const chunks: Uint8Array[] = [];
  let at = 0;
  for (let g = 0; g < total; g++) {
    viewOf(loca).setUint32(g * 4, at);
    const own = made[g - font.glyphs];
    if (!own && !keep.has(g)) continue;
    const data = own ? madeOutline(font, own) : bytesOf(font.outline(g));
    const padded = new Uint8Array(Math.ceil(data.length / 4) * 4);
    padded.set(data);
    chunks.push(padded);
    at += padded.length;
  }
  viewOf(loca).setUint32(total * 4, at);
  return { loca, glyf: join(chunks), total };
}

function join(parts: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

function metrics(font: TrueType, made: readonly MadeGlyph[]) {
  const total = font.glyphs + made.length;
  const hmtx = new Uint8Array(total * 4);
  const [v, old] = [viewOf(hmtx), table(font.tables, 'hmtx')];
  const long = table(font.tables, 'hhea').getUint16(34);
  for (let g = 0; g < total; g++) {
    const own = made[g - font.glyphs];
    v.setUint16(g * 4, own ? own.advance : font.advance(g));
    const left = g < long ? g * 4 + 2 : long * 4 + (g - long) * 2;
    v.setInt16(g * 4 + 2, own ? madeLeft(font, own) : old.getInt16(left));
  }
  const hhea = bytesOf(table(font.tables, 'hhea'));
  viewOf(hhea).setUint16(34, total);
  return { hmtx, hhea };
}

function checksum(b: Uint8Array): number {
  const v = viewOf(b);
  let sum = 0;
  for (let i = 0; i + 3 < b.length; i += 4) sum = (sum + v.getUint32(i)) >>> 0;
  return sum;
}

/** Soubor písma z tabulek (pořadí podle abecedy, součty, zarovnání na 4 bajty). */
function fontFile(tables: ReadonlyMap<string, Uint8Array>): Uint8Array {
  const list = [...tables].sort(([a], [b]) => (a < b ? -1 : 1));
  const n = list.length;
  const power = Math.floor(Math.log2(n));
  const head = new Uint8Array(12 + n * 16);
  const v = viewOf(head);
  v.setUint32(0, 0x00010000);
  [n, 2 ** power * 16, power, (n - 2 ** power) * 16].forEach((x, i) => v.setUint16(4 + i * 2, x));
  let at = head.length;
  const body = list.map(([tag, data], i) => {
    const padded = new Uint8Array(Math.ceil(data.length / 4) * 4);
    padded.set(data);
    const r = 12 + i * 16;
    [...tag].forEach((c, k) => v.setUint8(r + k, c.charCodeAt(0)));
    v.setUint32(r + 4, checksum(padded));
    v.setUint32(r + 8, at);
    v.setUint32(r + 12, data.length);
    at += padded.length;
    return padded;
  });
  const file = join([head, ...body]);
  const headAt = list.findIndex(([t]) => t === 'head');
  viewOf(file).setUint32(v.getUint32(12 + headAt * 16 + 8) + 8, (0xb1b0afba - checksum(file)) >>> 0);
  return file;
}

export function subsetFont(font: TrueType, used: Iterable<number>, made: readonly MadeGlyph[]): Uint8Array {
  const { loca, glyf, total } = glyphTables(font, used, made);
  const { hmtx, hhea } = metrics(font, made);
  const head = bytesOf(table(font.tables, 'head'));
  viewOf(head).setUint32(8, 0);
  viewOf(head).setInt16(50, 1);
  const maxp = bytesOf(table(font.tables, 'maxp'));
  const m = viewOf(maxp);
  m.setUint16(4, total);
  if (maxp.length >= 32) {
    m.setUint16(28, Math.max(m.getUint16(28), ...made.map((x) => x.parts.length), 1));
    m.setUint16(30, m.getUint16(30) + 1);
  }
  const out = new Map<string, Uint8Array>([
    ['glyf', glyf],
    ['head', head],
    ['hhea', hhea],
    ['hmtx', hmtx],
    ['loca', loca],
    ['maxp', maxp],
  ]);
  for (const tag of COPIED) {
    const t = font.tables.get(tag);
    if (t) out.set(tag, bytesOf(t));
  }
  return fontFile(out);
}
