// Vyhledání těles a vrcholů u hrany (RD-102): roztříděné do čtverců půdorysu, aby se hrana zábradlí z tisíců
// dílků neporovnávala s každým z nich.
import type { Vec3 } from '../covering/frame.ts';

const CELL = 250;
/** Těleso přes víc čtverců (madlo, deska podesty) se netřídí a vrací se vždy. */
const MAX_CELLS = 64;

const cell = (v: number) => Math.floor(v / CELL);
const key = (i: number, j: number) => `${i},${j}`;

interface Box {
  readonly lo: Vec3;
  readonly hi: Vec3;
}

/** Tělesa, jejichž obálka zvětšená o `margin` může obsahovat bod (kandidáti – přesný test je na volajícím). */
export function boxIndex<T extends Box>(boxes: readonly T[], margin: number): (p: Vec3) => readonly T[] {
  const grid = new Map<string, T[]>();
  const large: T[] = [];
  for (const b of boxes) {
    const [i0, i1] = [cell(b.lo.x - margin), cell(b.hi.x + margin)];
    const [j0, j1] = [cell(b.lo.y - margin), cell(b.hi.y + margin)];
    // Obrácená porovnání: těleso s neplatnou obálkou (NaN) se netřídí, rozhodne o něm přesný test.
    if (!((i1 - i0 + 1) * (j1 - j0 + 1) <= MAX_CELLS)) {
      large.push(b);
      continue;
    }
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const k = key(i, j);
        const list = grid.get(k);
        if (list) list.push(b);
        else grid.set(k, [b]);
      }
  }
  return (p) => {
    const list = grid.get(key(cell(p.x), cell(p.y)));
    if (!list) return large;
    return large.length ? [...large, ...list] : list;
  };
}

/** Různé body v kvádru lo–hi zvětšeném o `margin`. */
export function pointIndex(points: readonly Vec3[], margin: number): (lo: Vec3, hi: Vec3) => Vec3[] {
  const unique = [...new Map(points.map((p) => [`${p.x},${p.y},${p.z}`, p])).values()];
  const grid = new Map<string, Vec3[]>();
  for (const p of unique) {
    const k = key(cell(p.x), cell(p.y));
    const list = grid.get(k);
    if (list) list.push(p);
    else grid.set(k, [p]);
  }
  return (lo, hi) => {
    const within = (p: Vec3) =>
      p.x >= lo.x - margin &&
      p.x <= hi.x + margin &&
      p.y >= lo.y - margin &&
      p.y <= hi.y + margin &&
      p.z >= lo.z - margin &&
      p.z <= hi.z + margin;
    const [i0, i1] = [cell(lo.x - margin), cell(hi.x + margin)];
    const [j0, j1] = [cell(lo.y - margin), cell(hi.y + margin)];
    // Dlouhá šikmá hrana přes víc čtverců, než je bodů: rychlejší je projít body.
    if (!((i1 - i0 + 1) * (j1 - j0 + 1) <= unique.length)) return unique.filter(within);
    const out: Vec3[] = [];
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) for (const p of grid.get(key(i, j)) ?? []) if (within(p)) out.push(p);
    return out;
  };
}
