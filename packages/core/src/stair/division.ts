// Dělení stupňů (navrh-schodiste-2 část 2.4, doplněk E9): počet výšek celkem a po ramenech a úrovně všech
// nášlapů. H z vazby na podlaží, n = nejmenší s h ≤ mez (nebo zadané), h = H / n přesně; výšky se mezi ramena
// rozdělí podle délek výstupních čar tak, aby b vyšlo co nejstejněji. Rameno s n výškami má n − 1 stupnic,
// n-tý nášlap je podesta nebo podlaha (u napojení `flush` má poslední rameno stupnic n). Špendlíky platí
// vždy (rozhodnutí C2): počet výšek ramene, výška podesty, úroveň jednoho stupně; co nejde splnit, se
// vynechá a zapíše do poznámek (kontrola je ohlásí). Čistý výpočet bez geometrie.
import type { StairDivision } from './footprint.ts';

export interface DivisionFlight {
  /** Délka výstupní čáry zóny (mm). */
  readonly length: number;
  /** Špendlík počtu výšek. */
  readonly pin: number | null;
}

export interface DivisionInput {
  readonly height: number;
  readonly riserMax: number;
  readonly division: StairDivision;
  readonly flights: readonly DivisionFlight[];
  /** Špendlíky výšky podest: `after` = kolik ramen leží pod podestou, `level` = mm nad nástupem. */
  readonly landingPins: readonly { after: number; level: number }[];
  /** Úrovně stupňů z výjimek (číslo výšky → mm nad nástupem). */
  readonly stepLevels: Readonly<Record<number, number>>;
}

export interface DivisionNote {
  readonly kind: 'landingLevel' | 'stepLevel' | 'risersSum';
  readonly text: string;
}

export interface DivisionResult {
  /** Počet výšek celkem (součet ramen, E9). */
  readonly risers: number;
  readonly perFlight: readonly number[];
  readonly treads: readonly number[];
  /** Úroveň po j-té výšce nad nástupem, j = 0…n (0 a H na koncích). */
  readonly levels: readonly number[];
  readonly notes: readonly DivisionNote[];
}

const sum = (a: readonly number[]) => a.reduce((s, x) => s + x, 0);

/** Rozdělí `total` kusů úměrně vahám (největší zbytek), každý dostane aspoň své minimum. */
export function apportion(total: number, weights: readonly number[], mins: readonly number[]): number[] {
  const out = [...mins];
  const W = sum(weights) || 1;
  for (let left = total - sum(out); left > 0; left--) {
    let best = 0;
    let gap = -Infinity;
    weights.forEach((w, i) => {
      const g = (total * w) / W - (out[i] as number);
      if (g > gap + 1e-9) [best, gap] = [i, g];
    });
    out[best] = (out[best] as number) + 1;
  }
  return out;
}

/** Výšky ramen jednoho úseku mezi pevnými úrovněmi; `flush` = poslední rameno úseku končí výstupním stupněm. */
function splitFlights(n: number, fl: readonly DivisionFlight[], d: StairDivision, flush: boolean): number[] {
  const free = fl.flatMap((f, i) => (f.pin === null ? [i] : []));
  const out = fl.map((f) => f.pin ?? 1);
  if (!free.length) return out;
  const last = fl.length - 1;
  const flushFree = flush && fl[last]?.pin === null;
  const R = Math.max(free.length, n - sum(fl.map((f) => f.pin ?? 0)));
  const treads = R - free.length + (flushFree ? 1 : 0);
  let t: number[];
  if (d.going === 'fit') {
    const lens = free.map((i) => (fl[i] as DivisionFlight).length);
    const mins = free.map((i) => (flushFree && i === last ? 1 : 0));
    // Každé rameno s délkou dostane aspoň jednu stupnici, když jich je dost.
    const wish = free.map((i, k) =>
      Math.max(mins[k] as number, (fl[i] as DivisionFlight).length > 1 ? 1 : 0),
    );
    t = apportion(treads, lens, sum(wish) <= treads ? wish : mins);
  } else {
    const b = d.going;
    let left = treads;
    t = free.map((i, k) => {
      const fit = Math.max(0, Math.floor((fl[i] as DivisionFlight).length / b + 0.01));
      const take = k === free.length - 1 ? left : Math.min(left, fit);
      left -= take;
      return take;
    });
  }
  free.forEach((i, k) => {
    out[i] = Math.max(1, (t[k] as number) + (flushFree && i === last ? 0 : 1));
  });
  return out;
}

interface Segment {
  readonly from: number;
  readonly to: number;
  readonly rise: number;
}

/** Úseky ramen mezi pevnými úrovněmi (nástup, připíchnuté podesty, výstup). */
function segments(inp: DivisionInput, notes: DivisionNote[]): { segs: Segment[]; marks: number[] } {
  const F = inp.flights.length;
  const segs: Segment[] = [];
  const marks: number[] = [];
  let from = 0;
  let level = 0;
  for (const p of [...inp.landingPins].sort((a, b) => a.after - b.after)) {
    const ok = p.after > from && p.after < F && p.level > level + 1 && p.level < inp.height - 1;
    if (!ok) {
      if (!(p.after === from && Math.abs(p.level - level) < 0.01))
        notes.push({
          kind: 'landingLevel',
          text: `výška podesty ${Math.round(p.level)} mm nejde dodržet (musí ležet mezi sousedními úrovněmi)`,
        });
      continue;
    }
    segs.push({ from, to: p.after, rise: p.level - level });
    marks.push(p.level);
    from = p.after;
    level = p.level;
  }
  segs.push({ from, to: F, rise: inp.height - level });
  return { segs, marks };
}

/** Úrovně po každé výšce: lineárně mezi pevnými body (podesty, výjimky stupňů). */
function levelsOf(
  n: number,
  H: number,
  fixed: Map<number, number>,
  inp: DivisionInput,
  notes: DivisionNote[],
) {
  const anchors = new Map<number, number>([[0, 0], ...fixed, [n, H]]);
  for (const [key, v] of Object.entries(inp.stepLevels)) {
    const k = Number(key);
    const idx = [...anchors.keys()].sort((a, b) => a - b);
    const lo = Math.max(...idx.filter((i) => i < k));
    const hi = Math.min(...idx.filter((i) => i > k));
    const ok =
      Number.isInteger(k) &&
      k > 0 &&
      k < n &&
      !anchors.has(k) &&
      v > (anchors.get(lo) as number) + 1 &&
      v < (anchors.get(hi) as number) - 1;
    if (ok) anchors.set(k, v);
    else notes.push({ kind: 'stepLevel', text: `úroveň stupně ${key} (${Math.round(v)} mm) nejde dodržet` });
  }
  const idx = [...anchors.keys()].sort((a, b) => a - b);
  const levels: number[] = [];
  for (let a = 0; a < idx.length - 1; a++) {
    const [i0, i1] = [idx[a] as number, idx[a + 1] as number];
    const [z0, z1] = [anchors.get(i0) as number, anchors.get(i1) as number];
    for (let j = i0; j < i1; j++) levels[j] = z0 + ((z1 - z0) * (j - i0)) / (i1 - i0);
  }
  levels[n] = H;
  return levels;
}

export function divideStair(inp: DivisionInput): DivisionResult {
  const notes: DivisionNote[] = [];
  const d = inp.division;
  const want = d.risers === 'auto' ? Math.max(1, Math.ceil(inp.height / inp.riserMax - 1e-9)) : d.risers;
  const { segs, marks } = segments(inp, notes);
  const part = (s: Segment) => inp.flights.slice(s.from, s.to);
  const mins = segs.map((s) => sum(part(s).map((f) => f.pin ?? 1)));
  const fixed = segs.map((s) => part(s).every((f) => f.pin !== null));
  const free = segs.flatMap((_, i) => (fixed[i] ? [] : [i]));
  const counts = [...mins];
  const rest = want - sum(mins.filter((_, i) => fixed[i]));
  if (free.length)
    apportion(
      rest,
      free.map((i) => (segs[i] as Segment).rise),
      free.map((i) => mins[i] as number),
    ).forEach((c, k) => (counts[free[k] as number] = c));
  const perFlight = segs.flatMap((s, i) =>
    splitFlights(counts[i] as number, part(s), d, d.top === 'flush' && i === segs.length - 1),
  );
  const risers = sum(perFlight);
  if (d.risers !== 'auto' && risers !== d.risers)
    notes.push({
      kind: 'risersSum',
      text: `součet výšek po ramenech ${perFlight.join(' + ')} = ${risers} nesouhlasí se zadaným počtem ${d.risers}`,
    });
  const last = perFlight.length - 1;
  const treads = perFlight.map((r, i) => (d.top === 'flush' && i === last ? r : r - 1));
  const fixedLevels = new Map<number, number>();
  segs.slice(0, -1).forEach((s, i) => fixedLevels.set(sum(perFlight.slice(0, s.to)), marks[i] as number));
  return { risers, perFlight, treads, levels: levelsOf(risers, inp.height, fixedLevels, inp, notes), notes };
}
