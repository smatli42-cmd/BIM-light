// Sloučení čar: kde by na téže přímce ležely dvě přes sebe (hrany dvou dílů vedle sebe), zůstane jedna – silnější.
import type { LineClass, VisibleLine } from './types.ts';

/** Vzdálenost, ve které dvě čáry splývají (mm papíru). */
const NEAR = 0.03;
/** Pořadí přednosti: silnější čára překryje slabší. */
const ORDER: readonly LineClass[] = ['cut', 'outline', 'inner', 'layer'];

/** Strana, na kterou míří všechny čáry; „nešikovný“ úhel, aby se svislé ani vodorovné nepřeklápěly. */
const WAY = { x: Math.cos(0.6479), y: Math.sin(0.6479) };

interface Row {
  /** Směr (jednotkový, na stranu `WAY`) a posun přímky. */
  readonly ux: number;
  readonly uy: number;
  readonly off: number;
  /** Úsek po přímce. */
  from: number;
  to: number;
  readonly v: VisibleLine;
}

function rowOf(v: VisibleLine): Row {
  let [dx, dy] = [v.bx - v.ax, v.by - v.ay];
  const l = Math.hypot(dx, dy);
  [dx, dy] = [dx / l, dy / l];
  if (dx * WAY.x + dy * WAY.y < 0) [dx, dy] = [-dx, -dy];
  const [a, b] = [v.ax * dx + v.ay * dy, v.bx * dx + v.by * dy];
  return { ux: dx, uy: dy, off: v.ay * dx - v.ax * dy, from: Math.min(a, b), to: Math.max(a, b), v };
}

/** Úhel od `WAY` v celých stupních. */
const degree = (r: Row): number =>
  Math.round((Math.atan2(r.uy * WAY.x - r.ux * WAY.y, r.ux * WAY.x + r.uy * WAY.y) / Math.PI) * 180);

/** Leží čára `r` na přímce čáry `s` (oba konce v toleranci)? */
function onLine(s: Row, r: Row, tol: number): boolean {
  for (const [x, y] of [
    [r.v.ax, r.v.ay],
    [r.v.bx, r.v.by],
  ] as const)
    if (Math.abs(y * s.ux - x * s.uy - s.off) > tol) return false;
  return true;
}

/** Úsek [a, b] bez už obsazených úseků. */
function minus(a: number, b: number, taken: readonly Row[]): [number, number][] {
  let free: [number, number][] = [[a, b]];
  for (const t of taken)
    free = free.flatMap(([p, q]) => {
      if (t.to <= p || t.from >= q) return [[p, q]];
      const out: [number, number][] = [];
      if (t.from > p) out.push([p, t.from]);
      if (t.to < q) out.push([t.to, q]);
      return out;
    });
  return free;
}

/** Sloučí překryvy na téže přímce; delší čáry určují přímku. */
export function mergeCollinear(lines: readonly VisibleLine[], unit: number): VisibleLine[] {
  const tol = NEAR * unit;
  const cell = tol * 40;
  const kept = new Map<string, Row[]>();
  const keys = (r: Row): string[] => {
    const a = degree(r);
    const n = Math.floor(r.from / cell);
    return Array.from({ length: Math.floor(r.to / cell) - n + 1 }, (_, i) => `${a}|${n + i}`);
  };
  const near = (r: Row) => {
    const a = degree(r);
    const seen = new Set<Row>();
    for (const k of keys(r))
      for (const d of [-1, 0, 1]) {
        for (const s of kept.get(`${a + d}|${k.split('|')[1]}`) ?? []) seen.add(s);
      }
    return [...seen].filter((s) => onLine(s, r, tol));
  };
  const out: VisibleLine[] = [];
  const rows = lines.map(rowOf);
  const rank = (r: Row) => ORDER.indexOf(r.v.cls);
  rows.sort((a, b) => rank(a) - rank(b) || b.to - b.from - (a.to - a.from));
  for (const r of rows) {
    const taken = near(r);
    for (const [a, b] of minus(r.from, r.to, taken)) {
      if (b - a < tol && taken.length) continue;
      const at = (t: number) => ({ x: t * r.ux - r.off * r.uy, y: t * r.uy + r.off * r.ux });
      const [p, q] = [at(a), at(b)];
      const v = { ...r.v, ax: p.x, ay: p.y, bx: q.x, by: q.y };
      out.push(v);
      const part = { ...r, from: a, to: b, v };
      for (const k of keys(part)) kept.set(k, [...(kept.get(k) ?? []), part]);
    }
  }
  return out;
}
