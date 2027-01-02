// Cíle kóty na hranicích vrstev a lících střechy a směr, kterým se mezi nimi měří – společné pro nástroj Kóta, příkaz
// sectionDim.create i dotaz sectionDim.layers, aby myš a AI dělaly totéž (základ 6).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Section } from '../section/types.ts';
import { layerLines, leans, lineRun, type SectionLayerLine } from './layer-lines.ts';
import { runsAlong } from './along.ts';
import { isPointRef, pointOf, type DimPoint } from './line-ends.ts';
import { layerLevel, lineZ, parallel, refLine } from './points.ts';
import type { SectionDimOrientation, SectionDimRef, SectionLayerRef } from './types.ts';

export interface LayerTarget {
  readonly ref: SectionLayerRef;
  readonly line: SectionLayerLine;
}

/** Odkaz na čáru v místě `p`; místo nese jen šikmá čára a hranice, která je v řezu víckrát. */
const refOf = (l: SectionLayerLine, more: boolean, p: Vec2): SectionLayerRef => ({
  ...{ kind: 'layer', elementId: l.elementId, boundary: l.boundary },
  ...(l.band !== undefined && { band: l.band }),
  ...((more || leans(l)) && { spot: p }),
});

const middle = (l: SectionLayerLine): Vec2 => ({
  x: Math.round((l.a.x + l.b.x) / 2),
  y: (l.a.y + l.b.y) / 2,
});

const key = (l: SectionLayerLine) => `${l.elementId}/${l.boundary}/${l.band ?? ''}`;

/** Bod čáry nejblíž kurzoru (celé mm po výkrese). */
function onLine(l: SectionLayerLine, p: Vec2): Vec2 {
  if (lineRun(l) === 'vertical') return { x: l.a.x, y: Math.round(p.y) };
  const u = Math.min(l.b.x, Math.max(l.a.x, Math.round(p.x)));
  return { x: u, y: lineZ(l, u) };
}

const places = new WeakMap<readonly SectionLayerLine[], Map<string, Set<number>>>();

/** Je táž hranice v řezu na víc místech (zalomený řez, dvě roviny střechy)? Kusy v jedné přímce jsou jedno místo. */
function twice(lines: readonly SectionLayerLine[], l: SectionLayerLine): boolean {
  let known = places.get(lines);
  if (!known) {
    places.set(lines, (known = new Map()));
    for (const x of lines) {
      const at = Math.round(lineRun(x) === 'vertical' ? x.a.x : x.a.y);
      known.set(key(x), (known.get(key(x)) ?? new Set()).add(at));
    }
  }
  return (known.get(key(l))?.size ?? 0) > 1;
}

/** Cíl kóty na čáře `line` v místě kurzoru `p`. */
export const layerTargetAt = (m: Model, s: Section, line: SectionLayerLine, p: Vec2): LayerTarget => ({
  line,
  ref: refOf(line, twice(layerLines(m, s), line), onLine(line, p)),
});

/** Všechny čáry vrstev řezu s odkazem v půlce čáry. */
export const layerDimTargets = (m: Model, s: Section): LayerTarget[] =>
  layerLines(m, s).map((l) => layerTargetAt(m, s, l, middle(l)));

/** Směry, kterými jde odkaz kótovat. */
export function refDirections(m: Model, s: Section, r: SectionDimRef): readonly SectionDimOrientation[] {
  if (isPointRef(r)) {
    const p = pointOf(m, s, r);
    return p ? [...(p.dir ? ['aligned' as const] : []), 'vertical', 'horizontal'] : [];
  }
  if (r.kind === 'side') return ['horizontal'];
  if (r.kind !== 'layer') return ['vertical'];
  const l = refLine(m, s, r);
  if (l) return lineDirections(l);
  return layerLevel(m, r) === null ? [] : ['vertical'];
}

export const lineDirections = (l: SectionLayerLine): readonly SectionDimOrientation[] =>
  ({
    vertical: ['horizontal'] as const,
    horizontal: ['vertical'] as const,
    sloped: ['aligned', 'vertical', 'horizontal'] as const,
  })[lineRun(l)];

/** Směr kóty s koncem šikminy: dva konce téhož směru podél ní, jinak delší z obou os, které jdou. */
function pointDirection(
  refs: readonly SectionDimRef[],
  ends: readonly DimPoint[],
  common: readonly SectionDimOrientation[],
): SectionDimOrientation | null {
  const [first, ...rest] = ends;
  const all = ends.length === refs.length && common.includes('aligned');
  if (first && all && rest.every((p) => runsAlong(first, p))) return 'aligned';
  const axes = common.filter((o) => o !== 'aligned');
  if (axes.length < 2) return axes[0] ?? null;
  const at = [
    ...ends.map((p) => p.at),
    ...refs.flatMap((r) => (r.kind === 'layer' && r.spot ? [r.spot] : [])),
  ];
  const [p, q] = [at[0], at.at(-1)];
  return p && q && Math.abs(p.x - q.x) > Math.abs(p.y - q.y) ? 'horizontal' : 'vertical';
}

/** Směr kóty, když ho nikdo nezvolil: úroveň svisle, bok vodorovně, rovnoběžné šikmé čáry kolmo k nim. */
export function naturalOrientation(
  m: Model,
  s: Section,
  refs: readonly SectionDimRef[],
): SectionDimOrientation | null {
  const dirs = refs.map((r) => refDirections(m, s, r));
  const common = (['aligned', 'vertical', 'horizontal'] as const).filter((o) =>
    dirs.every((d) => d.includes(o)),
  );
  const ends = refs.flatMap((r) => pointOf(m, s, r) ?? []);
  if (ends.length) return pointDirection(refs, ends, common);
  if (common[0] !== 'aligned') return common[0] ?? null;
  const lines = refs.flatMap((r) => (r.kind === 'layer' ? (refLine(m, s, r) ?? []) : []));
  const [first] = lines;
  if (first && lines.every((l) => parallel(first, l))) return 'aligned';
  const at = refs.flatMap((r) => (r.kind === 'layer' && r.spot ? [r.spot] : []));
  const [p, q] = [at[0], at.at(-1)];
  return p && q && Math.abs(p.x - q.x) > Math.abs(p.y - q.y) ? 'horizontal' : 'vertical';
}

/** Povrch ve spádu: druhá hranice téže desky se měří v témže místě; dvě místa jedné hranice zůstanou (převýšení spádu). */
function inSlope(
  m: Model,
  s: Section,
  first: { readonly ref: SectionLayerRef; readonly spot: Vec2 },
  r: SectionLayerRef,
): SectionLayerRef {
  if (!r.spot || r.elementId !== first.ref.elementId || r.boundary === first.ref.boundary) return r;
  const { x } = first.spot;
  const line = refLine(m, s, { ...r, spot: { x, y: r.spot.y } });
  return line ? { ...r, spot: { x, y: lineZ(line, x) } } : r;
}

/**
 * Místa na šikmých čárách téhož směru: rovnoběžné čáry se měří v témže místě jako první z nich, jinak by kóta tloušťky
 * ukázala rozdíl sklonu.
 */
export function settlePlaces(
  m: Model,
  s: Section,
  refs: readonly SectionDimRef[],
  o: SectionDimOrientation,
): SectionDimRef[] {
  let first: { readonly ref: SectionLayerRef; readonly spot: Vec2; readonly line: SectionLayerLine } | null =
    null;
  return refs.map((r) => {
    if (r.kind !== 'layer') return r;
    const line = refLine(m, s, r.spot || !first ? r : { ...r, spot: first.spot });
    if (!line || lineRun(line) === 'vertical' || (line.rise !== undefined && lineRun(line) !== 'sloped'))
      return r;
    if (!first) {
      if (r.spot) first = { ref: r, spot: r.spot, line };
      return r;
    }
    if (line.rise === undefined) return inSlope(m, s, first, r);
    if (!parallel(first.line, line)) return r;
    if (o === 'horizontal') {
      const u = line.a.x + ((first.spot.y - line.a.y) * (line.b.x - line.a.x)) / (line.b.y - line.a.y);
      return { ...r, spot: { x: u, y: first.spot.y } };
    }
    return { ...r, spot: { x: first.spot.x, y: lineZ(line, first.spot.x) } };
  });
}
