// Složit zpět na vikýř, 2. krok (docs/navrh-podkrovi-detaily.md 4): míry vikýře přečtené z dílů. Ručně upravený díl může
// mít míru jinou než ostatní, proto se zkusí poloha z čela, střechy i bočnic a vybere ta, která sedí na nejvíc dílů.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Roof } from '../roof/types.ts';
import { dormerGeometry, unplacedGeometry, type DormerGeometry } from './geometry.ts';
import { dormerParts, type DormerParts } from './parts.ts';
import { along, inward, type DormerPieces } from './recognize.ts';
import { DEFAULT_DORMER, DORMER_LIMITS, type Dormer, type DormerPart, type DormerSettings } from './types.ts';

/** Souřadnice dílů jsou v modelu na desetiny mm: blízké celé číslo je zadaná míra. */
const whole = (v: number) => (Math.abs(v - Math.round(v)) <= 0.15 ? Math.round(v) : Math.round(v * 10) / 10);

/** Poloha vikýře podle jednoho dílu: vnější líce bočnic a líc čela. */
interface Place {
  readonly s0: number;
  readonly s1: number;
  readonly vf: number;
}

function places(p: DormerPieces): Place[] {
  const { edge: e, front, cheekA, cheekB, roof } = p;
  const ends = [front.path.start, front.path.end];
  const fs = ends.map((q) => along(e, q)).sort((a, b) => a - b) as [number, number];
  const rs = roof.outline.map((q) => along(e, q));
  const cs = [along(e, cheekA.path.start), along(e, cheekB.path.start)] as const;
  const cv = Math.min(
    ...[cheekA, cheekB].flatMap((w) => [w.path.start, w.path.end]).map((q) => inward(e, q)),
  );
  const spans = [
    [Math.min(...rs), Math.max(...rs)],
    [fs[0], fs[1]],
    [cs[0], cs[1]],
  ] as const;
  const fronts = [Math.min(...roof.outline.map((q) => inward(e, q))), inward(e, front.path.start), cv];
  const out: Place[] = [];
  for (const [s0, s1] of spans)
    for (const vf of fronts)
      if (!out.some((o) => Math.hypot(o.s0 - s0, o.s1 - s1, o.vf - vf) < 0.5)) out.push({ s0, s1, vf });
  return out;
}

/** Skladby dílů: typ vikýře, který jich sedí nejvíc; `null` = žádný nesedí ani na čelo, ani na obě bočnice. */
export function bestType(m: Model, p: DormerPieces): Id | null {
  const score = (front: Id, cheek: Id, roof: Id) =>
    Number(p.front.typeId === front) +
    Number(p.cheekA.typeId === cheek) +
    Number(p.cheekB.typeId === cheek) +
    Number(p.roof.typeId === roof);
  const [best] = Object.values(m.dormerTypes)
    .map((t) => ({
      id: t.id,
      n: score(t.frontWallTypeId, t.cheekWallTypeId, t.roofTypeId ?? p.main.typeId),
    }))
    .sort((a, b) => b.n - a.n);
  return best && best.n >= 2 ? best.id : null;
}

function settingsAt(p: DormerPieces, typeId: Id, at: Place): DormerSettings {
  const { roof, eave, front } = p;
  const edge = (i: number) => roof.edges[(eave + i) % roof.edges.length];
  const facade = !front.roofBase;
  const h = roof.hollowEave;
  return {
    ...DEFAULT_DORMER,
    typeId,
    front: facade ? 'facade' : 'roof',
    frontBase: facade ? whole(front.height.baseOffset) : DEFAULT_DORMER.frontBase,
    width: whole(at.s1 - at.s0),
    // U čela na střeše se odečte horní líc hlavní střechy, až je spočítaný (withFrontHeight).
    frontHeight: whole(roof.refOffset - front.height.baseOffset),
    eaveDistance: whole(at.vf),
    roofTo: 'slope',
    slope: edge(0)?.slope ?? DEFAULT_DORMER.slope,
    overhangFront: edge(0)?.overhang ?? 0,
    overhangSide: edge(1)?.overhang ?? 0,
    ...(h && { eave: 'hollow', eaveHeight: h.height, eaveBoard: h.thickness, eaveMaterialId: h.materialId }),
  };
}

/** Výška čela přesně ke spodku čela, který generátor spočítal. */
function withFrontHeight(d: Dormer, roof: Roof, g: DormerGeometry): Dormer {
  const frontHeight = whole(roof.refOffset - (g.zf - g.elevation));
  return { ...d, settings: { ...d.settings, frontHeight } };
}

/** Sklon, který nikdo nezadal (dlouhé desetinné číslo), vznikl dotažením na hřeben: najde, o kolik pod ním je. */
function asRidge(m: Model, main: Roof, d: Dormer, g: DormerGeometry): Dormer {
  const { slope } = d.settings;
  if (Math.abs(slope * 10 - Math.round(slope * 10)) < 1e-6) return d;
  const drop = whole((g.tanMain - g.tanDormer) * (g.vRidge - g.vHole));
  const [lo, hi] = DORMER_LIMITS.ridgeDrop;
  if (drop < lo || drop > hi) return d;
  const ridge: Dormer = {
    ...d,
    settings: { ...d.settings, roofTo: 'ridge', ridgeDrop: drop, slope: DEFAULT_DORMER.slope },
  };
  const r = dormerGeometry(m, main, ridge);
  return typeof r !== 'string' && Math.abs(r.slope - slope) < 0.01 ? ridge : d;
}

export interface Measured {
  readonly dormer: Dormer;
  readonly geometry: DormerGeometry;
  readonly parts: DormerParts;
  /** Díly, které jsou jiné než spočítané (ručně upravené). */
  readonly changed: readonly DormerPart[];
  /** Vikýř s těmito mírami se do roviny střechy nevejde (text proč); díly jsou spočítané jen pro porovnání. */
  readonly problem?: string;
}

/** Poloha, která do střechy vyjde, má přednost; pak ta, kde se liší nejmíň dílů. */
const better = (a: Measured, b: Measured) =>
  !a.problem === !b.problem ? a.changed.length < b.changed.length : !a.problem;

/** Všechny zkoušené polohy až po první, která sedí celá; text = geometrie nevychází vůbec. */
export function measureAll(
  m: Model,
  p: DormerPieces,
  base: Pick<Dormer, 'id' | 'status' | 'variant'> & { readonly typeId: Id },
  changedParts: (built: DormerParts) => DormerPart[],
): Measured[] | string {
  const ids = {
    ...{ front: p.front.id, cheekA: p.cheekA.id, cheekB: p.cheekB.id },
    ...{ roof: p.roof.id, hole: p.hole.id },
  };
  let problem = 'Díly netvoří pultový vikýř';
  const all: Measured[] = [];
  for (const at of places(p)) {
    const { typeId, ...rest } = base;
    const first: Dormer = {
      ...rest,
      roofId: p.main.id,
      edge: p.edgeIndex,
      along: whole((at.s0 + at.s1) / 2),
      settings: settingsAt(p, typeId, at),
      removed: [],
    };
    const g0 = unplacedGeometry(m, p.main, first);
    if (typeof g0 === 'string') {
      problem = g0;
      continue;
    }
    const high = withFrontHeight(first, p.roof, g0);
    const g1 = dormerGeometry(m, p.main, high);
    const dormer = typeof g1 === 'string' ? high : asRidge(m, p.main, high, g1);
    const geometry = unplacedGeometry(m, p.main, dormer);
    if (typeof geometry === 'string') {
      problem = geometry;
      continue;
    }
    const parts = dormerParts(p.main, dormer, geometry, ids);
    const changed = changedParts(parts);
    const placed = dormerGeometry(m, p.main, dormer);
    const now = { dormer, geometry, parts, changed, ...(typeof placed === 'string' && { problem: placed }) };
    all.push(now);
    if (!changed.length && !now.problem) break;
  }
  return all.length ? all : problem;
}

/** Vikýř s mírami z dílů; text = geometrie nevychází vůbec (`changedParts` řekne, které díly se liší). */
export function measureDormer(...args: Parameters<typeof measureAll>): Measured | string {
  const all = measureAll(...args);
  return typeof all === 'string' ? all : all.reduce((best, x) => (better(x, best) ? x : best));
}
