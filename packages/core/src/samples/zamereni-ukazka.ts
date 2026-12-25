// Vymyšlené zaměření pro ukázku a testy (navrh-teren T1c): body na vymyšleném kopci, z nich seznam TXT nebo plochý
// výkres DXF s výškou v textu. Žádné skutečné místo ani soubor geodeta v repu není.
import { dxfEntity, dxfFile, dxfLayer, dxfLine, dxfPoly } from './dxf-ukazka.ts';

export type HeightAt = (e: number, n: number) => number;

export interface InventedPoint {
  readonly no: string;
  readonly e: number;
  readonly n: number;
  readonly z: number;
  readonly code: string;
}

/** Opakovatelná náhoda 0–1. */
function dice(seed: number): () => number {
  let r = seed * 7919 + 1;
  return () => (r = (r * 16807) % 2147483647) / 2147483647;
}
const cm = (v: number) => Math.round(v * 100) / 100;

/** Mřížka 9 × 7 bodů po `step` metrech kolem středu, posunutá náhodně; výška = kopec + 6 cm ± 2 cm. */
export function inventedPoints(centre: readonly [number, number], height: HeightAt, o: { seed?: number; step?: number; cols?: number; rows?: number } = {}): InventedPoint[] {
  const { seed = 2, step = 6, cols = 9, rows = 7 } = o;
  const r = dice(seed);
  const out: InventedPoint[] = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const e = cm(centre[0] + (i - (cols - 1) / 2) * step + (r() - 0.5) * step * 0.5);
      const n = cm(centre[1] + (j - (rows - 1) / 2) * step + (r() - 0.5) * step * 0.5);
      const no = `00112${String(out.length + 1).padStart(4, '0')}`;
      const edge = i === 0 || j === 0 || i === cols - 1 || j === rows - 1;
      out.push({ no, e, n, z: cm(height(e, n) + 0.06 + (r() - 0.5) * 0.04), code: edge ? 'plot' : 'ter' });
    }
  return out;
} // prettier-ignore

export interface ListOptions {
  readonly order?: 'yx' | 'xy';
  readonly comma?: boolean;
  readonly negative?: boolean;
  /** Oddělovač sloupců. */
  readonly split?: string;
  readonly unit?: 'm' | 'mm';
  readonly header?: string;
  /** Čísla bodů, které mají výšku 0,00. */
  readonly zero?: readonly string[];
}

/** Seznam bodů: číslo, Y, X, výška, kód. */
export function surveyTxt(points: readonly InventedPoint[], o: ListOptions = {}): string {
  const f = (v: number, d = 2) => (o.comma ? v.toFixed(d).replace('.', ',') : v.toFixed(d));
  const [sign, k] = [o.negative ? 1 : -1, o.unit === 'mm' ? 1000 : 1];
  const rows = points.map((p) => {
    const [y, x] = [f(sign * p.e * k, k > 1 ? 0 : 2), f(sign * p.n * k, k > 1 ? 0 : 2)];
    const at = o.order === 'xy' ? [x, y] : [y, x];
    return [p.no, ...at, o.zero?.includes(p.no) ? f(0) : f(p.z), p.code].join(o.split ?? '  ');
  });
  return `${o.header ? `${o.header}\n` : ''}${rows.join('\n')}\n`;
}

export interface DrawingOptions {
  /** Posun levého dolního rohu textu od bodu (m). */
  readonly offset?: readonly [number, number];
  /** Vodorovné zarovnání textu: vlevo, na střed, vpravo. */
  readonly align?: 0 | 1 | 2;
  readonly comma?: boolean;
  /** O kolik jsou výšky v textu zkrácené. */
  readonly short?: number;
  /** Kolikátý text je odsunutý jinam (0 = žádný). */
  readonly movedEach?: number;
  readonly mark?: 'cross' | 'point' | 'circle' | 'block';
  readonly layers?: { readonly points: string; readonly heights: string; readonly numbers: string };
  /** Chyby: bod bez výšky, dva texty, výška o 10 m jinde, text bez bodu (indexy bodů). */
  readonly errors?: { readonly missing?: number; readonly two?: number; readonly typo?: number; readonly orphan?: readonly [number, number, number] }; // prettier-ignore
  readonly negative?: boolean;
  readonly seed?: number;
  readonly textHeight?: number;
  /** Natočení textů (°). */
  readonly turn?: number;
}

const text = (layer: string, x: number, y: number, h: number, value: string, align = 0, deg = 0) =>
  dxfEntity('TEXT', layer, [10, x], [20, y], [40, h], [1, value], ...(deg ? [[50, deg] as const] : []), ...(align ? ([[72, align], [11, x], [21, y]] as const) : [])); // prettier-ignore

/** Plochý výkres: značky bodů, výšky a čísla jako texty, dvě ploché hrany a cizí čísla (parcely, kóta, potrubí). */
export function surveyDxf(points: readonly InventedPoint[], o: DrawingOptions = {}): string {
  const { offset = [0.7, 0.35], align = 0, short = 200, movedEach = 0, mark = 'cross', errors = {} } = o;
  const { textHeight: h = 0.9, turn = 0 } = o;
  const L = o.layers ?? { points: 'BODY', heights: 'VYSKY', numbers: 'CISLA' };
  const f = (v: number) => (o.comma ? v.toFixed(2).replace('.', ',') : v.toFixed(2));
  const r = dice((o.seed ?? 2) + 50);
  const s = o.negative === false ? -1 : 1;
  const out: string[] = [];
  const at = (p: { e: number; n: number }) => [s * p.e, s * p.n] as const;
  const rad = (turn * Math.PI) / 180;
  points.forEach((p, i) => {
    const [x, y] = at(p);
    if (mark === 'cross')
      out.push(dxfLine(L.points, x - 0.2, y - 0.2, x + 0.2, y + 0.2), dxfLine(L.points, x - 0.2, y + 0.2, x + 0.2, y - 0.2)); // prettier-ignore
    else if (mark === 'point') out.push(dxfEntity('POINT', L.points, [10, x], [20, y], [30, 0]));
    else if (mark === 'circle') out.push(dxfEntity('CIRCLE', L.points, [10, x], [20, y], [40, 0.15]));
    else out.push(dxfEntity('INSERT', L.points, [2, 'BOD'], [10, x], [20, y]));
    const moved = movedEach > 0 && i % movedEach === movedEach - 1;
    const [dx, dy] = moved
      ? [-offset[0] - 1.6 + (r() - 0.5) * 0.3, offset[1] + 0.9 + (r() - 0.5) * 0.4]
      : offset;
    const put = (a: number, b: number) => [x + a * Math.cos(rad) - b * Math.sin(rad), y + a * Math.sin(rad) + b * Math.cos(rad)] as const; // prettier-ignore
    const z = p.z - short + (errors.typo === i ? 10 : 0);
    if (errors.missing !== i) out.push(text(L.heights, ...put(dx, dy), h, f(z), align, turn));
    if (errors.two === i)
      out.push(text(L.heights, ...put(dx + 0.05, dy + h * 1.15), h, f(z + 0.38), align, turn));
    out.push(text(L.numbers, ...put(0.7, -0.35 - h), h * 0.75, String(5001 + i), 0, turn));
  });
  const { orphan } = errors;
  if (orphan) out.push(text(L.heights, s * orphan[0], s * orphan[1], h, f(orphan[2] - short)));
  const first = points[0] as InventedPoint;
  const [x0, y0] = at(first);
  const other = [['PARCELY', '123/4', 3], ['PARCELY', '48', 8], ['SITE', 'DN 200', 13], ['KOTY', '32.50', 19]] as const; // prettier-ignore
  for (const [layer, value, d] of other) out.push(text(layer, x0 + d, y0 - 3.4, 1.4, value));
  const line = (from: number, dy: number) => dxfPoly('HRANY', false, ...points.slice(from, from + 6).map((p) => [s * p.e, s * p.n + dy] as const)); // prettier-ignore
  out.push(line(20, 0), line(30, 0));
  const block = dxfLine('0', -0.2, 0, 0.2, 0) + dxfLine('0', 0, -0.2, 0, 0.2);
  const blocks = `0\nBLOCK\n8\n0\n2\nBOD\n70\n0\n10\n0\n20\n0\n${block}0\nENDBLK\n8\n0\n`;
  const layers = [L.points, L.heights, L.numbers, 'HRANY', 'KOTY', 'PARCELY', 'SITE'].map((n) => dxfLayer(n, 7)).join(''); // prettier-ignore
  return dxfFile({ units: 6, layers, ...(mark === 'block' && { blocks }), entities: out.join('') });
}
