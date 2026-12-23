// Obrys glyfu TrueType jako cesta PDF v jednotkách písma: bílá lemovka textu se kreslí obrysem, ne textem, aby se
// text při hledání a kopírování neopakoval. Kvadratické křivky písma se převedou na kubické.
import { num } from '../content.ts';
import type { TrueType } from './truetype.ts';

interface Point {
  readonly x: number;
  readonly y: number;
  readonly on: boolean;
}

export interface Component {
  readonly glyph: number;
  readonly m: readonly [number, number, number, number, number, number];
}

const F2 = 1 / 16384;

/** Části složeného glyfu (písmeno + háček) s maticí; posun podle bodů se nečte. */
export function components(v: DataView): Component[] {
  const out: Component[] = [];
  let at = 10;
  for (let more = true; more;) {
    const flags = v.getUint16(at);
    const glyph = v.getUint16(at + 2);
    const words = !!(flags & 1);
    const [dx, dy] = words
      ? [v.getInt16(at + 4), v.getInt16(at + 6)]
      : [v.getInt8(at + 4), v.getInt8(at + 5)];
    at += words ? 8 : 6;
    let [a, b, c, d] = [1, 0, 0, 1];
    if (flags & 8) {
      a = d = v.getInt16(at) * F2;
      at += 2;
    } else if (flags & 0x40) {
      [a, d] = [v.getInt16(at) * F2, v.getInt16(at + 2) * F2];
      at += 4;
    } else if (flags & 0x80) {
      [a, b, c, d] = [0, 2, 4, 6].map((k) => v.getInt16(at + k) * F2) as [number, number, number, number];
      at += 8;
    }
    out.push({ glyph, m: [a, b, c, d, flags & 2 ? dx : 0, flags & 2 ? dy : 0] });
    more = !!(flags & 0x20);
  }
  return out;
}

export const isComposite = (v: DataView): boolean => v.byteLength > 0 && v.getInt16(0) < 0;

function simple(v: DataView): Point[][] {
  const n = v.getInt16(0);
  const ends = Array.from({ length: n }, (_, i) => v.getUint16(10 + i * 2));
  const count = (ends[n - 1] ?? -1) + 1;
  let at = 10 + n * 2;
  at += 2 + v.getUint16(at);
  const flags: number[] = [];
  while (flags.length < count) {
    const f = v.getUint8(at++);
    flags.push(f);
    if (f & 8) for (let r = v.getUint8(at++); r > 0; r--) flags.push(f);
  }
  const axis = (short: number, same: number) => {
    let value = 0;
    return flags.map((f) => {
      if (f & short) value += f & same ? v.getUint8(at++) : -v.getUint8(at++);
      else if (!(f & same)) {
        value += v.getInt16(at);
        at += 2;
      }
      return value;
    });
  };
  const xs = axis(2, 16);
  const ys = axis(4, 32);
  const pts = flags.map((f, i): Point => ({ x: xs[i] as number, y: ys[i] as number, on: !!(f & 1) }));
  return ends.map((e, i) => pts.slice(i ? (ends[i - 1] as number) + 1 : 0, e + 1));
}

const place = (p: Point, [a, b, c, d, e, f]: Component['m']): Point => ({
  x: a * p.x + c * p.y + e,
  y: b * p.x + d * p.y + f,
  on: p.on,
});

/** Obrysy glyfu i se složenými částmi. */
export function contours(font: TrueType, glyph: number, depth = 0): Point[][] {
  const v = font.outline(glyph);
  if (!v.byteLength || depth > 5) return [];
  if (!isComposite(v)) return simple(v);
  return components(v).flatMap((c) =>
    contours(font, c.glyph, depth + 1).map((ring) => ring.map((p) => place(p, c.m))),
  );
}

const mid = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: true });

function ringPath(ring: readonly Point[]): string {
  if (ring.length < 2) return '';
  const at = (i: number) => ring[i % ring.length] as Point;
  const first = ring.findIndex((p) => p.on);
  const start = first >= 0 ? at(first) : mid(at(0), at(1));
  const from = first >= 0 ? first + 1 : 1;
  const out = [`${num(start.x)} ${num(start.y)} m`];
  let cur = start;
  const total = ring.length;
  for (let k = 0; k < total; k++) {
    const p = at(from + k);
    if (p.on) {
      if (k < total - 1) out.push(`${num(p.x)} ${num(p.y)} l`);
      cur = p;
      continue;
    }
    const next = k === total - 1 ? start : at(from + k + 1);
    const end = next.on ? next : mid(p, next);
    const c = [cur, end].map(
      (q) => `${num(q.x + ((p.x - q.x) * 2) / 3)} ${num(q.y + ((p.y - q.y) * 2) / 3)}`,
    );
    out.push(`${c.join(' ')} ${num(end.x)} ${num(end.y)} c`);
    cur = end;
    if (next.on) k++;
  }
  return [...out, 'h'].join('\n');
}

/** Cesta glyfu v jednotkách písma, posunutá o `dx`. */
export const glyphPath = (font: TrueType, glyph: number, dx = 0): string =>
  contours(font, glyph)
    .map((ring) => ringPath(dx ? ring.map((p) => ({ ...p, x: p.x + dx })) : ring))
    .filter(Boolean)
    .join('\n');
