// Složit zpět na vikýř, 3. krok (docs/navrh-podkrovi-detaily.md 4): díly dostanou vazbu na nový vikýř. Díl jiný než
// spočítaný zůstane ručně upravený se zámkem, ostatní dál počítá generátor. Okna, kóty i id dílů zůstanou.
import type { Ceiling } from '../ceiling/types.ts';
import { solvedCeiling } from '../ceiling/solve.ts';
import { intersectPolys, polygonsArea } from '../covering/polygon.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { sameData } from '../model/same.ts';
import { putElements, putOpenings, putSlabOpenings } from '../model/update.ts';
import type { Opening } from '../opening/types.ts';
import type { Roof } from '../roof/types.ts';
import type { Wall } from '../wall/types.ts';
import { CEILING_KEY, flatCeiling } from './ceiling-part.ts';
import { describeChanges, shorterRoof } from './compare.ts';
import { nextDormerMark, putDormerType } from './dormer-type.ts';
import { generateDormer } from './generate.ts';
import { kneeGaps } from './knee-gap.ts';
import { bestType, measureDormer, type Measured } from './measure.ts';
import type { DormerParts } from './parts.ts';
import { dormerPieces, type DormerPieces } from './recognize.ts';
import type { Dormer, DormerPart } from './types.ts';

/** Menší rozdíl polohy je zaokrouhlení, ne ruční úprava (mm). */
export const TOL = 1;

export const nearly = (a: number, b: number) => Math.abs(a - b) <= TOL;
const samePoints = (a: readonly Vec2[], b: readonly Vec2[]) =>
  a.length === b.length && a.every((p) => b.some((q) => dist(p, q) <= TOL));

function sameWall(a: Wall, b: Wall): boolean {
  return (
    a.typeId === b.typeId &&
    a.status === b.status &&
    a.referenceLine === b.referenceLine &&
    a.side === b.side &&
    dist(a.path.start, b.path.start) <= TOL &&
    dist(a.path.end, b.path.end) <= TOL &&
    // U stěny na střeše výška nad podlažím nic neurčuje, spodek jde po střeše.
    (!!a.roofBase || nearly(a.height.baseOffset, b.height.baseOffset)) &&
    sameData(a.roofAttach, b.roofAttach) &&
    a.roofBase?.roofId === b.roofBase?.roofId &&
    nearly(a.roofBase?.offset ?? 0, b.roofBase?.offset ?? 0)
  );
}

function sameRoof(a: Roof, b: Roof, eave: number): boolean {
  const edge = (r: Roof, i: number) => r.edges[i % r.edges.length];
  return (
    a.typeId === b.typeId &&
    a.status === b.status &&
    samePoints(a.outline, b.outline) &&
    a.eaveCut === b.eaveCut &&
    nearly(a.refOffset, b.refOffset) &&
    [0, 1, 2, 3].every((i) => {
      const [x, y] = [edge(a, eave + i), edge(b, i)];
      return (
        x?.kind === y?.kind && x?.breakHeight === y?.breakHeight && nearly(x?.overhang ?? 0, y?.overhang ?? 0)
      );
    }) &&
    Math.abs((edge(a, eave)?.slope ?? 0) - (edge(b, 0)?.slope ?? 0)) < 0.01 &&
    sameData(a.joinRoof, b.joinRoof) &&
    sameData(a.hollowEave, b.hollowEave)
  );
}

/** Které nalezené díly jsou jiné než spočítané. */
export const changedParts = (p: DormerPieces) => (built: DormerParts) => {
  const wall = (key: 'front' | 'cheekA' | 'cheekB') =>
    built.walls.some((w) => w.generator?.key === key && sameWall(p[key], w)) ? [] : [key];
  const out: DormerPart[] = [...wall('front'), ...wall('cheekA'), ...wall('cheekB')];
  if (!sameRoof(p.roof, built.roof, p.eave)) out.push('roof');
  if (!samePoints(p.hole.outline, built.hole.outline)) out.push('hole');
  return out;
};

/** Typ vikýře podle skladeb dílů: nejbližší z projektu, jinak nový. */
export function withType(m: Model, p: DormerPieces, newId: IdGenerator): { model: Model; typeId: Id } {
  const known = bestType(m, p);
  if (known) return { model: m, typeId: known };
  const mark = nextDormerMark(m);
  // Liší-li se bočnice, upravená je spíš ta, která není z typu čela.
  const cheek = p.cheekB.typeId === p.front.typeId ? p.cheekB : p.cheekA;
  const t = {
    ...{ id: newId(), name: `Pultový vikýř ${mark}`, mark, kind: 'shed' as const },
    ...{ frontWallTypeId: p.front.typeId, cheekWallTypeId: cheek.typeId },
    roofTypeId: p.roof.typeId === p.main.typeId ? null : p.roof.typeId,
  };
  return { model: putDormerType(m, t), typeId: t.id };
}

/**
 * Přerušení nadezdívky pod čelem: prázdné otvory na spočítaných místech dostanou zpět vazbu. Kde otvor není, uživatel ho
 * smazal (nebo nikdy nebyl) a zeď zůstane celá – klíč jde do `removed`, obnoví ho *Vrátit generátoru*.
 */
function linkedGaps(m: Model, x: Measured, storeyId: Id): { gaps: Opening[]; removed: string[] } {
  const plain = Object.values(m.openings).filter((o) => !o.generator && !o.fill && o.kind === 'through');
  const skip = new Set(plain.map((o) => o.id));
  const rest = Object.fromEntries(Object.entries(m.openings).filter(([id]) => !skip.has(id)));
  const removed: string[] = [];
  const wanted = kneeGaps({ ...m, openings: rest }, x.dormer, x.geometry, storeyId, (key) => key);
  const gaps = wanted.flatMap((gap) => {
    const shift = (o: Opening) => Math.abs(o.offset - gap.offset) + Math.abs(o.width - gap.width);
    const was = plain
      .filter((o) => o.hostId === gap.hostId && shift(o) < 600)
      .sort((a, b) => shift(a) - shift(b))[0];
    if (!gap.generator) return [];
    if (!was) {
      removed.push(gap.generator.key ?? '');
      return [];
    }
    const locked = shift(was) > TOL || !nearly(was.height, gap.height) || !nearly(was.sill, gap.sill);
    return [{ ...was, generator: { ...gap.generator, locked } }];
  });
  return { gaps, removed };
}

/** Údaje podhledu, které vikýř počítá nebo nechává; cokoli navíc (rastr, hrany, úrovně) nastavil uživatel. */
const COMPUTED: ReadonlySet<string> = new Set<keyof Ceiling>([
  ...(['id', 'ifcClass', 'category', 'discipline', 'storeyId', 'status', 'variant'] as const),
  ...(['typeId', 'height', 'outline', 'graphicOverride'] as const),
]);

/** Rovný podhled vikýře: podhled s vlastním obrysem, který vikýř vyplňuje; jiný tvar zůstane se zámkem. */
function withCeiling(m: Model, d: Dormer): { dormer: Dormer; ceiling: Ceiling | null } {
  const off = { dormer: d, ceiling: null };
  for (const c of Object.values(m.ceilings)) {
    const ours = c.status === d.status && sameData(c.variant, d.variant) && !c.generator;
    const s = ours && c.outline.kind === 'own' ? solvedCeiling(m, c.id) : null;
    if (!s || s.plan.length !== 1 || s.levels.length !== 1) continue;
    const plan = s.plan;
    const room = flatCeiling(m, d);
    const clearHeight = room ? Math.round(s.bottom - room.floor) : 0;
    const dormer = { ...d, settings: { ...d.settings, flatCeiling: true, clearHeight } };
    const f = flatCeiling(m, dormer);
    if (!f || f.storeyId !== c.storeyId || clearHeight < f.min || clearHeight > f.max) continue;
    const own = [{ outer: f.outline.points, holes: [] }];
    const both = polygonsArea(intersectPolys(plan, own));
    if (both < 0.9 * Math.max(polygonsArea(plan), polygonsArea(own))) continue;
    const same =
      c.outline.kind === 'own' && samePoints(c.outline.points, f.outline.points) && !!c.outline.rises;
    const plain = same && Object.keys(c).every((k) => COMPUTED.has(k)) && (!f.type || f.type.id === c.typeId);
    return { dormer, ceiling: { ...c, generator: { generatorId: d.id, locked: !plain, key: CEILING_KEY } } };
  }
  return off;
}

export interface Composed {
  readonly model: Model;
  readonly dormer: Dormer;
  /** Ručně upravené díly, které zůstaly se zámkem. */
  readonly locked: readonly DormerPart[];
  /** Totéž u podhledu vikýře. */
  readonly ceilingLocked: boolean;
  /** Zeď pod čelem zůstala bez výřezu. */
  readonly kneeWhole: boolean;
}

/** Dá dílům vazbu na vikýř `x`; díly v `locked` zůstanou ručně upravené, ostatní dopočítá generátor. */
export function linkDormer(
  model: Model,
  p: DormerPieces,
  x: Measured,
  locked: readonly DormerPart[],
  newId: IdGenerator,
): Composed {
  const link = (key: DormerPart) => ({
    generator: { generatorId: x.dormer.id, locked: locked.includes(key), key },
  });
  const { gaps, removed } = linkedGaps(model, x, p.main.storeyId);
  const elements = (['front', 'cheekA', 'cheekB', 'roof'] as const).map((k) => ({ ...p[k], ...link(k) }));
  let m = putSlabOpenings(putElements(model, elements), [{ ...p.hole, ...link('hole') }]);
  m = putOpenings(m, gaps);
  const { dormer, ceiling } = withCeiling(m, { ...x.dormer, removed });
  if (ceiling) m = { ...m, ceilings: { ...m.ceilings, [ceiling.id]: ceiling } };
  m = { ...m, dormers: { ...m.dormers, [dormer.id]: dormer } };
  return {
    model: generateDormer(m, dormer, newId),
    dormer,
    locked,
    ceilingLocked: !!ceiling?.generator?.locked,
    kneeWhole: removed.length > 0,
  };
}

/** Složí vikýř z dílů, ke kterým patří `id`; text = proč to nejde (model se nemění). */
export function composeDormer(model: Model, id: Id, newId: IdGenerator): Composed | string {
  const p = dormerPieces(model, id);
  if (typeof p === 'string') return p;
  const t = withType(model, p, newId);
  const base = { id: newId(), typeId: t.typeId, status: p.roof.status, variant: p.roof.variant };
  const x = measureDormer(t.model, p, base, changedParts(p));
  if (typeof x === 'string') return x;
  const why = () => describeChanges(t.model, p, x);
  if (x.problem) return `${x.problem}. ${shorterRoof(p, x)}${why()}`.trim();
  if (x.changed.length > 3)
    return `Díly k sobě jako vikýř nesedí: liší se víc než tři z pěti (${x.changed.length}). ${why()}`;
  return linkDormer(t.model, p, x, x.changed, newId);
}
