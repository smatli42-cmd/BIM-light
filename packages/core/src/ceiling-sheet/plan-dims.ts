// Kam se kóty výkresu podhledů položí (P6): řady vně podhledu na volnější straně, nejblíž řetěz, dál celkový rozměr. Číslo,
// které by krylo sousední, dostane další řadu; krátká krajní kóta má číslo venku na prodloužené čáře (ČSN 01 3130).
import { ceilingFrame } from '../ceiling/dim-edges.ts';
import { dimensionLine, withLineThrough } from '../dimension/align.ts';
import { formatDimension } from '../dimension/format.ts';
import { viewDimensionSettings } from '../dimension/look.ts';
import { isCeilingDimension, type LinearDimension } from '../dimension/types.ts';
import { dot, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putDimensions } from '../model/update.ts';
import { sectionFrame } from '../section/frame.ts';
import { sectionOnStorey } from '../section/mark.ts';
import type { DimensionSettings } from '../style/dimension-settings.ts';
import { activeAnnotationLayer } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import { dimPairs, sheetCeilings, type DimPair } from './plan-pairs.ts';

/** První řada od podhledu a rozteč řad (mm papíru); vpravo a dole je dál, číslo tam leží mezi čarou a stěnou. */
const FIRST = { far: 13, near: 16 } as const;
const STEP = 6.5;
/** Šířka znaku vůči výšce písma a mezera kolem čísla (mm papíru). */
const CHAR = 0.6;
const AIR = 0.6;
/** Šipka s písmenem řezu od konce čáry (mm papíru). */
const MARK = 9;
/** Víc řad už se nehledá. */
const ROWS = 40;
/** Jak daleko kolem podhledu se hledají stěny sousedních místností (mm). */
const NEAR = [600, 2200] as const;
/** Osa stěny, u které podhled končí, je blíž (mm); vzdálenější stěnu kóty volného podhledu přeskočí. */
const OWN_WALL = 200;
/** Po kolika mm se stěna zkouší. */
const PROBE = 400;

/** Obsazené místo: kótovací čára a úsek, který na ní zabírá číslo (body modelu). */
interface Taken {
  readonly line: readonly [Vec2, Vec2];
  readonly text: readonly [Vec2, Vec2];
  /** Jak daleko musí být řada kóty (mm papíru); chybí = rozteč řad. */
  readonly apart?: number;
}

export interface DimPlace {
  readonly pair: DimPair;
  /** Bod, kterým kótovací čára vede (mm modelu). */
  readonly through: Vec2;
  readonly textShift: number;
}

type Side = 'low' | 'high';
type Placing = ReturnType<typeof sideOf>;

/** Body stavby kolem podhledu: poloha podél strany a vzdálenost ven od ní (mm). */
function around(p: DimPair, side: Side, points: readonly Vec2[]) {
  const { whole: w, toLocal } = ceilingFrame(p.s);
  const [lo, hi, a, b] = p.axis === 'x' ? [w.x0, w.x1, w.y0, w.y1] : [w.y0, w.y1, w.x0, w.x1];
  return points.flatMap((q) => {
    const { x, y } = toLocal(q);
    const [along, across] = p.axis === 'x' ? [x, y] : [y, x];
    return along > lo && along < hi ? [side === 'high' ? across - b : a - across] : [];
  });
}

/** Úsečka po krocích `PROBE`. */
function probes(a: Vec2, b: Vec2): Vec2[] {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / PROBE));
  return Array.from({ length: n + 1 }, (_, i) => ({
    x: a.x + ((b.x - a.x) * i) / n,
    y: a.y + ((b.y - a.y) * i) / n,
  }));
}

/** Co je za stranou podhledu: sousední místnost a kam sahají jiné podhledy a blízká stěna (mm ven, 0 = nic). */
function beyond(m: Model, p: DimPair, side: Side): { busy: boolean; reach: number } {
  const { storeyId } = p.s.ceiling;
  const walls = Object.values(m.elements).flatMap((e) =>
    e.category === 'wall' && e.storeyId === storeyId ? around(p, side, probes(e.path.start, e.path.end)) : [],
  );
  const others = sheetCeilings(m, storeyId).flatMap((s) =>
    s.ceiling.id === p.s.ceiling.id
      ? []
      : s.plan.flatMap(({ outer }) =>
          around(
            p,
            side,
            outer.flatMap((a, i) => probes(a, outer[(i + 1) % outer.length] as Vec2)),
          ),
        ),
  );
  const near = walls.filter((d) => d > OWN_WALL && d <= NEAR[0]);
  return {
    busy: walls.some((d) => d > NEAR[0] && d < NEAR[1]),
    reach: Math.max(0, ...near, ...others),
  };
}

/** Kóty vodorovné nahoře, svislé vlevo; naproti, když je tam volněji. Přes jiný podhled kóta nevede, řady začnou až za ním. */
function sideOf(m: Model, p: DimPair): { side: Side; reach: number } {
  const [want, other]: [Side, Side] = p.axis === 'x' ? ['high', 'low'] : ['low', 'high'];
  const [a, b] = [beyond(m, p, want), beyond(m, p, other)];
  const cost = (x: typeof a) => (x.busy ? 1 : 0) + (x.reach > NEAR[0] ? 1 : 0);
  return cost(b) < cost(a) ? { side: other, reach: b.reach } : { side: want, reach: a.reach };
}

/** Kóty, které v pohledu už jsou (ruční), aby se nové položily mimo ně. */
function handDims(m: Model, view: View): Taken[] {
  return Object.values(m.dimensions).flatMap((d): Taken[] => {
    const l = d.storeyId === view.storeyId && !isCeilingDimension(d) ? dimensionLine(m, d) : null;
    return l ? [{ line: [l.start, l.end], text: [l.start, l.end] }] : [];
  });
}

/** Písmena řezů u konců čar: číslo kóty přes ně nesmí. */
function marks(m: Model, view: View): Taken[] {
  return Object.values(m.sections).flatMap((s) => {
    if (s.kind !== 'section' || !sectionOnStorey(m, s, view.storeyId)) return [];
    const { look } = sectionFrame(s);
    const far = MARK * view.scale;
    return [s.points[0], s.points.at(-1)].flatMap((p): Taken[] => {
      if (!p) return [];
      const q = { x: p.x + look.x * far, y: p.y + look.y * far };
      return [{ line: [p, q], text: [p, q], apart: 3.5 }];
    });
  });
}

/** Kryje se nová kóta s položenou? Jen rovnoběžné ve stejné řadě. */
function clash(t: Taken, n: Taken, scale: number): boolean {
  const dir = norm(sub(n.line[1], n.line[0]));
  const across = (q: Vec2) => dot(sub(q, n.line[0]), { x: -dir.y, y: dir.x });
  const span = (l: readonly [Vec2, Vec2]) => {
    const [a, b] = [dot(l[0], dir), dot(l[1], dir)];
    return [Math.min(a, b), Math.max(a, b)] as const;
  };
  const meets = (a: readonly [Vec2, Vec2], b: readonly [Vec2, Vec2], gap: number) => {
    const [p, q] = [span(a), span(b)];
    return p[0] < q[1] + gap && q[0] < p[1] + gap;
  };
  if (Math.abs(across(t.line[0]) - across(t.line[1])) > 1) return false;
  if (Math.abs(across(t.line[0])) > (t.apart ?? STEP - 0.5) * scale) return false;
  return meets(t.text, n.text, AIR * scale) || meets(t.line, n.line, -1);
}

/** Místo čísla po kótovací čáře: na střed, u krátké krajní kóty venku. */
function textOf(p: DimPair, set: DimensionSettings, scale: number) {
  const half = (formatDimension(p.to - p.from, set).length * set.textHeight * CHAR * scale) / 2;
  const own = (p.to - p.from) / 2;
  const out = half + AIR * scale > own && p.end ? own + half + 2 * AIR * scale : 0;
  const shift = p.end === 'first' ? -out : out;
  const mid = (p.from + p.to) / 2 + shift;
  return { shift, text: [mid - half, mid + half] as const };
}

/** Řada kóty `row` od podhledu: čára, číslo a posun čísla. */
function inRow(p: DimPair, { side, reach }: Placing, row: number, set: DimensionSettings, scale: number) {
  const { whole: w, toModel } = ceilingFrame(p.s);
  const [a, b] = p.axis === 'x' ? [w.y0, w.y1] : [w.x0, w.x1];
  // Číslo leží nad čarou, u svislé kóty vlevo od ní.
  const away = (p.axis === 'x') === (side === 'high');
  const gap = ((away ? FIRST.far : FIRST.near) + row * STEP) * scale + reach;
  const c = side === 'high' ? b + gap : a - gap;
  const at = (t: number) => toModel(p.axis === 'x' ? { x: t, y: c } : { x: c, y: t });
  const { shift, text } = textOf(p, set, scale);
  return { line: [at(p.from), at(p.to)], text: [at(text[0]), at(text[1])], shift } as const;
}

function placed(m: Model, view: View): ReadonlyMap<string, DimPlace> {
  const set = viewDimensionSettings(m.display, view);
  const taken = [...handDims(m, view), ...marks(m, view)];
  const out = new Map<string, DimPlace>();
  const sides = new Map<string, Placing>();
  for (const p of dimPairs(m, view.storeyId)) {
    const id = `${p.s.ceiling.id}|${p.axis}`;
    const side = sides.get(id) ?? sideOf(m, p);
    sides.set(id, side);
    let row = 0;
    let n = inRow(p, side, row, set, view.scale);
    while (row < ROWS && taken.some((t) => clash(t, n, view.scale)))
      n = inRow(p, side, ++row, set, view.scale);
    taken.push(n);
    out.set(p.key, { pair: p, through: n.line[0], textShift: n.shift });
  }
  return out;
}

const cache = new WeakMap<Model, Map<View, ReadonlyMap<string, DimPlace>>>();

/** Kóty výkresu podle klíče i s jejich místem. */
export function dimPlaces(m: Model, view: View): ReadonlyMap<string, DimPlace> {
  const known = cache.get(m) ?? new Map<View, ReadonlyMap<string, DimPlace>>();
  cache.set(m, known);
  const hit = known.get(view) ?? placed(m, view);
  known.set(view, hit);
  return hit;
}

/** Kóta na svém místě; `was` = tatáž kóta před přepočtem (drží vrstvu, zámek a přepsaný text). */
export function autoDim(m: Model, view: View, p: DimPlace, id: Id, was?: LinearDimension): LinearDimension {
  const fresh: LinearDimension = {
    ...{ id, kind: 'linear', storeyId: view.storeyId, locked: false, value: 0, textOverride: null },
    ...{ annotationLayerId: activeAnnotationLayer(m, view), alignGroupId: null, generatorId: view.id },
    ...{ refs: p.pair.refs, ownerRef: 1, offset: 0 },
  };
  const { textShift: _t, anchor: _a, ...old } = was ?? fresh;
  const bare: LinearDimension = {
    ...old,
    ...{ refs: p.pair.refs, offset: 0 },
    ...(p.textShift && { textShift: p.textShift }),
  };
  return withLineThrough(putDimensions(m, [bare]), bare, p.through) as LinearDimension;
}

/** Leží kóta tam, kam ji položil program? Posunutou rukou přepočet nechá být. */
export const sameSpot = (a: LinearDimension, b: LinearDimension): boolean =>
  Math.abs(a.offset - b.offset) < 0.5 &&
  a.anchor === b.anchor &&
  Math.abs((a.textShift ?? 0) - (b.textShift ?? 0)) < 0.5;
