// Obrázky funkcí: stůl (deska a podnož), lavice, kuchyňská linka, samotná deska a soustružená noha – šikmo.
import { D, E, n1, R, type P2 } from './base.ts';
import { oblique, type Oblique } from './oblique.ts';
import { cushion } from './upholstery.ts';

export interface TableOpts {
  shape?: 'rect' | 'round';
  /** Třída podnože a desky: n = přidává se (modrá), g = stojí (šedá). */
  bn?: 'n' | 'g';
  tn?: 'n' | 'g';
  ox?: number;
  oy?: number;
  k?: number;
  W?: number;
  H?: number;
}
const DEPTH = 88;
const TOP = 6;
interface Base {
  readonly q: Oblique;
  readonly W: number;
  readonly z: number;
  readonly k: number;
  readonly bn: string;
  readonly tube: string;
}

const legs = ({ q, z, bn }: Base, s: number, at: readonly P2[]) =>
  at.map(([x, y]) => q.box(x, y, 0, s, s, z, bn));

function frame(b: Base): string {
  const { q, W, z, bn } = b;
  const [l1, l2, l3, l4] = legs(b, 8, [
    [8, DEPTH - 16],
    [W - 16, DEPTH - 16],
    [8, 8],
    [W - 16, 8],
  ]);
  const beam = (y: number) => q.box(8, y, z - 7, W - 16, 6, 7, bn);
  return beam(DEPTH - 16) + l1 + l2 + l3 + beam(8) + l4;
}

function pedestal({ q, W, z, k, bn }: Base): string {
  const [a, b] = [q.p(W / 2, DEPTH / 2, 2), q.p(W / 2, DEPTH / 2, z)];
  return (
    E(a[0], a[1], n1(38 * k), n1(16 * k), bn + 'f') + R(a[0] - 5 * k, b[1], 10 * k, a[1] - b[1], bn + 's')
  );
}

/** Dva rámy z trubek (X nebo lichoběžník) vzadu a vpředu. */
function trestles({ q, W, z, tube }: Base, cross: boolean): string {
  const one = (y: number) =>
    cross
      ? q.ln([22, y, 2], [W - 22, y, z], tube) + q.ln([W - 22, y, 2], [22, y, z], tube)
      : q.ln([10, y, 2], [28, y, z], tube) +
        q.ln([W - 10, y, 2], [W - 28, y, z], tube) +
        q.ln([10, y, 2], [W - 10, y, 2], tube);
  return one(DEPTH - 12) + one(12);
}

function bentTubes({ q, W, z, tube }: Base): string {
  const one = (x: number, s: number) => {
    const at = (dx: number, y: number, h: number): P2 => {
      const [u, v] = q.p(x + dx, y, h);
      return [n1(u), n1(v)];
    };
    const [a, b, d, e] = [at(0, 8, z), at(s * 16, 8, 2), at(s * 16, DEPTH - 8, 2), at(0, DEPTH - 8, z)];
    const bend = `Q${n1(b[0] - s * 2)} ${b[1]} ${n1(b[0] + 3)} ${n1(b[1] - 0.6)}`;
    return D(`M${a}${bend}L${n1(d[0] - 3)} ${n1(d[1] + 1)}Q${d[0]} ${d[1]} ${e}`, tube);
  };
  return one(22, -1) + one(W - 22, 1);
}

function baseOf(kind: string, b: Base): string {
  const { W } = b;
  if (kind === 'frame') return frame(b);
  if (kind === 'legs')
    return legs(b, 9, [
      [10, DEPTH - 20],
      [W - 20, DEPTH - 20],
      [10, 10],
      [W - 20, 10],
    ]).join('');
  if (kind === 'pedestal') return pedestal(b);
  if (kind === 'x' || kind === 'lich') return trestles(b, kind === 'x');
  return kind === 'tubka' ? bentTubes(b) : '';
}

export function tableOf(kind: string, o: TableOpts = {}): string {
  const { shape = 'rect', bn = 'n', tn = 'g', ox = 6, oy = 55, k = 0.29, W = 160, H = 100 } = o;
  const q = oblique(ox, oy, k);
  const s = baseOf(kind, { q, W, z: H - TOP, k, bn, tube: bn === 'n' ? 'tubn' : 'tubg' });
  if (shape === 'rect') return s + q.box(0, 0, H - TOP, W, DEPTH, TOP, tn);
  const c = q.p(W / 2, DEPTH / 2, H);
  const plate = (dy: number, cls: string) =>
    E(c[0], c[1] + dy, n1(W * 0.46 * k), n1(DEPTH * 0.27 * k), tn + cls);
  return s + plate(1.7, 's') + plate(0, 't');
}

/** Lavice s čalouněným sedákem; back = i opěrák. */
export function bench(kind: string, back = true): string {
  const q = oblique(7, 54, 0.33);
  const [x, y] = q.p(3, 44, 98);
  const rest = q.box(0, 44, 34, 160, 8, 66, 'g') + cushion(kind, x, y, 154 * 0.33, 48 * 0.33, 0.8);
  return q.box(0, 0, 0, 160, 50, 34, 'g') + (back ? rest : '') + q.box(0, 0, 34, 160, 44, 12, 'c');
}

/** Kuchyňská linka o třech skříňkách; top = třída pracovní desky, extra = co je na ní. */
export function kitchen(top: 'n' | 'g' = 'n', extra: (q: Oblique) => string = () => ''): string {
  const q = oblique(6, 54, 0.32);
  const c = (x: number) => q.box(x, 0, 10, 56, 60, 72, 'g');
  const row = q.box(4, 6, 0, 160, 50, 10, 'gd') + c(0) + c(56) + c(112);
  return row + q.box(-2, -3, 82, 172, 65, 7, top) + extra(q);
}

/** Deska stolu s doplňkem. */
export function topWith(extra: (q: Oblique) => string): string {
  const q = oblique(5, 46, 0.34);
  return q.box(0, 0, 0, 160, 92, 10, 'g') + extra(q);
}

/** Soustružená noha pod bodem x, y. */
export function turnedLeg(x: number, y: number, k = 1): string {
  const up = `h${6 * k}v${4 * k}c${4 * k} ${3 * k} ${2 * k} ${7 * k} ${-k} ${8 * k}l${-0.8 * k} ${14 * k}`;
  const down = `h${-2.4 * k}l${-0.8 * k} ${-14 * k}c${-3 * k} ${-k} ${-5 * k} ${-5 * k} ${-k} ${-8 * k}Z`;
  return D(`M${n1(x - 3 * k)} ${y}${up}${down}`, 'nf');
}
