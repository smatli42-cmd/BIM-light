// Čtení písma TrueType pro vložení do PDF: tabulky, znak → glyf, šířky a obrysy glyfů. Jen písma s obrysy `glyf`;
// písma OpenType s křivkami CFF se nevkládají (PdfFontFile s nimi hlásí chybu).
import { readKerning } from './kerning.ts';

export type Tables = ReadonlyMap<string, DataView>;

export interface TrueType {
  readonly tables: Tables;
  readonly unitsPerEm: number;
  readonly glyphs: number;
  readonly ascent: number;
  readonly descent: number;
  readonly box: readonly [number, number, number, number];
  /** Glyf znaku; 0 = písmo znak nemá. */
  glyph(code: number): number;
  advance(glyph: number): number;
  /** Úprava mezery dvojice glyfů (jednotky písma). */
  kern(left: number, right: number): number;
  /** Data glyfu; prázdné = glyf bez obrysu (mezera). */
  outline(glyph: number): DataView;
}

function readTables(data: Uint8Array): Tables {
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const kind = v.getUint32(0);
  if (kind !== 0x00010000 && kind !== 0x74727565) throw new Error('Písmo není TrueType');
  const out = new Map<string, DataView>();
  for (let i = 0; i < v.getUint16(4); i++) {
    const at = 12 + i * 16;
    const tag = String.fromCharCode(...[0, 1, 2, 3].map((k) => v.getUint8(at + k)));
    out.set(tag, new DataView(data.buffer, data.byteOffset + v.getUint32(at + 8), v.getUint32(at + 12)));
  }
  return out;
}

export function table(t: Tables, tag: string): DataView {
  const v = t.get(tag);
  if (!v) throw new Error(`Písmo nemá tabulku ${tag}`);
  return v;
}

/** Znak → glyf z tabulky `cmap` (formát 12 má přednost před 4). */
function readCmap(v: DataView): Map<number, number> {
  const subs = Array.from({ length: v.getUint16(2) }, (_, i) => v.getUint32(8 + i * 8));
  const of = (format: number) => subs.find((o) => v.getUint16(o) === format);
  const out = new Map<number, number>();
  const long = of(12);
  if (long !== undefined) {
    for (let i = 0; i < v.getUint32(long + 12); i++) {
      const g = long + 16 + i * 12;
      const [from, to, start] = [v.getUint32(g), v.getUint32(g + 4), v.getUint32(g + 8)];
      for (let c = from; c <= to; c++) out.set(c, start + c - from);
    }
    return out;
  }
  const short = of(4);
  if (short === undefined) throw new Error('Písmo nemá tabulku znaků Unicode');
  const n = v.getUint16(short + 6);
  for (let i = 0; i < n; i += 2) {
    const [end, start] = [v.getUint16(short + 14 + i), v.getUint16(short + 16 + n + i)];
    const [delta, at] = [v.getUint16(short + 16 + 2 * n + i), short + 16 + 3 * n + i];
    const range = v.getUint16(at);
    for (let c = start; c <= end && c < 0xffff; c++) {
      const g = range ? v.getUint16(at + range + 2 * (c - start)) : c;
      if (g || !range) out.set(c, (g + delta) & 0xffff);
    }
  }
  return out;
}

/** Písmo s příznakem „nevkládat“ (OS/2 fsType) se do PDF dát nesmí. */
function mayEmbed(t: Tables): boolean {
  const os2 = t.get('OS/2');
  return !os2 || (os2.getUint16(8) & 0x000f) !== 0x0002;
}

export function parseTrueType(data: Uint8Array): TrueType {
  const tables = readTables(data);
  if (!mayEmbed(tables)) throw new Error('Licence písma nedovoluje vložení do dokumentu');
  const [head, hhea, hmtx, loca, glyf] = ['head', 'hhea', 'hmtx', 'loca', 'glyf'].map((k) =>
    table(tables, k),
  ) as [DataView, DataView, DataView, DataView, DataView];
  const glyphs = table(tables, 'maxp').getUint16(4);
  const cmap = readCmap(table(tables, 'cmap'));
  const long = head.getInt16(50) === 1;
  const offset = (i: number) => (long ? loca.getUint32(i * 4) : loca.getUint16(i * 2) * 2);
  const metrics = hhea.getUint16(34);
  const kern = readKerning(tables.get('GPOS'));
  return {
    tables,
    unitsPerEm: head.getUint16(18),
    glyphs,
    ascent: hhea.getInt16(4),
    descent: hhea.getInt16(6),
    box: [head.getInt16(36), head.getInt16(38), head.getInt16(40), head.getInt16(42)],
    glyph: (c) => cmap.get(c) ?? 0,
    advance: (g) => hmtx.getUint16(Math.min(g, metrics - 1) * 4),
    kern,
    outline: (g) => new DataView(glyf.buffer, glyf.byteOffset + offset(g), offset(g + 1) - offset(g)),
  };
}
