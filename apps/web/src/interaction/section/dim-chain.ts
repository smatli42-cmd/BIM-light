// Cíle a řetěz nástroje Kóta v řezu: který cíl jde k vybraným přidat, kterým směrem se měří a kde leží kótovací čára.
// Směr u šikmé střechy volí panel nástroje nebo Tab; bez volby kolmo mezi rovnoběžnými čarami (jádro, naturalOrientation).
import {
  alongOffset,
  chainOffset,
  cross,
  dimPoints,
  footOffset,
  layerLines,
  layerTargetAt,
  leans,
  lineDir,
  lineDirections,
  lineRun,
  lineZ,
  naturalOrientation,
  parallel,
  sectionDimLevels,
  sectionDimPoints,
  sectionRefCoord,
  settlePlaces,
  sideTargets,
  snapAlignedDim,
  snapAlongDim,
  type DimPoint,
  type LevelTarget,
  type Model,
  type SectionDimOrientation,
  type SectionDimRef,
  type SectionLayerLine,
  type SectionLineSnap,
  type Vec2,
} from '@bim-light/core';
import { freshDims, offered } from './fresh.ts';
import { ofPoint, openAlong, pointDistance, pointMark } from './dim-end.ts';
import { segDist } from '../screen.ts';
import { alignDimLine, DIM_SNAP_PX, MERGED_PX } from './dims.ts';
import type { SectionSpace } from './space.ts';

/** Bez konce: úroveň podlaží jde přes celý výkres. */
export const BIG = 1e9;

const ORIGIN: Vec2 = { x: 0, y: 0 };

/** Cíl kóty: odkaz, konce čáry na výkrese a směry, kterými jde měřit. */
export interface DimTarget {
  readonly ref: SectionDimRef;
  /** Klíč odkazu (porovnání v řetězu bez převodu při každém pohybu myši). */
  readonly key: string;
  readonly a: Vec2;
  readonly b: Vec2;
  readonly dirs: readonly SectionDimOrientation[];
  /** Hranice vrstev nebo líc střechy; odkaz v místě kurzoru dá až klik. */
  readonly line?: SectionLayerLine;
  /** Konec šikminy nebo hřebene. */
  readonly point?: DimPoint;
}

export const ofLevel = (t: LevelTarget): DimTarget => ({
  ref: t.ref as SectionDimRef,
  key: JSON.stringify(t.ref),
  a: { x: Number.isFinite(t.u0) ? t.u0 : -BIG, y: t.z },
  b: { x: Number.isFinite(t.u1) ? t.u1 : BIG, y: t.z },
  dirs: ['vertical'],
});

export interface DimTargets {
  readonly model: Model;
  readonly levels: readonly LevelTarget[];
  readonly targets: readonly DimTarget[];
}

/** Všechny cíle řezu; hrany a boky až za vrstvami, v témže místě mají přednost. */
export function dimTargets(sp: SectionSpace): DimTargets {
  const { sec, sectionId } = sp;
  const { model } = sp.s;
  const levels = sectionDimLevels(model, sectionId).filter(offered);
  const lines = sec ? layerLines(model, sec) : [];
  const sides = sec ? sideTargets(model, sec).filter(offered) : [];
  const points = sec && freshDims() ? dimPoints(model, sec) : [];
  return {
    model,
    levels,
    targets: [
      ...lines.map((line, i): DimTarget => ({
        ref: { kind: 'layer', elementId: line.elementId, boundary: line.boundary },
        key: `vrstva ${i}`,
        ...{ a: line.a, b: line.b, dirs: lineDirections(line), line },
      })),
      ...sides.map((t): DimTarget => ({
        ref: t.ref,
        key: JSON.stringify(t.ref),
        ...{ a: { x: t.u, y: t.z0 }, b: { x: t.u, y: t.z1 }, dirs: ['horizontal'] },
      })),
      ...levels.map(ofLevel),
      ...points.map(ofPoint),
    ],
  };
}

export const isSloped = (t: DimTarget): boolean =>
  !!t.point?.dir || (!!t.line && lineRun(t.line) === 'sloped');
/** Čára není vodorovná: i povrch ploché střechy ve spádu. */
const isLeaning = (t: DimTarget): boolean => !!t.line && leans(t.line);

/** Vzdálenost kurzoru od cíle; null = mimo dosah, nebo vrstva slitá s lícem (z dálky se bere líc jako v půdorysu). */
export function targetDistance(sp: SectionSpace, t: DimTarget, p: Vec2): number | null {
  const tol = sp.px(DIM_SNAP_PX);
  if (t.point) return pointDistance(sp, t.point, p);
  if (t.line && t.line.inset > 0.5 && t.line.inset < sp.px(MERGED_PX)) return null;
  if (isLeaning(t)) {
    const d = segDist(p, t.a, t.b);
    return d <= tol ? d : null;
  }
  const flat = t.a.y === t.b.y && t.dirs[0] === 'vertical';
  const [along, lo, hi] = flat ? [p.x, t.a.x, t.b.x] : [p.y, t.a.y, t.b.y];
  const d = Math.abs(flat ? p.y - t.a.y : p.x - t.a.x);
  return along < lo - tol || along > hi + tol || d > tol ? null : d;
}

/** Dvě hranice blíž u sebe (px) myš spolehlivě nerozliší: přednost má ta s čárou vrstvy. */
const TWIN_PX = 4;

/**
 * Hranice, mezi kterými u kurzoru přepíná Tab: první ta s čárou zvolenou ve skladbě, pak ostatní hranice téhož prvku
 * hned vedle ní. `near` je od nejbližšího cíle; bez čáry u nejbližší hranice prázdné.
 */
export function markedTwins(sp: SectionSpace, near: readonly DimTarget[]): readonly DimTarget[] {
  const best = near[0]?.line;
  if (!best) return [];
  const beside = near.filter(
    ({ line: l }) =>
      l?.elementId === best.elementId &&
      lineRun(l) === lineRun(best) &&
      (l === best || (parallel(l, best) && lineGap(l, best) < sp.px(TWIN_PX))),
  );
  const first = beside.find((t) => t.line?.marked);
  return first && beside.length > 1 ? [first, ...beside.filter((t) => t !== first)] : [];
}

/** Kolmá vzdálenost rovnoběžných čar (mm). */
const lineGap = (a: SectionLayerLine, b: SectionLayerLine): number =>
  Math.abs(cross(lineDir(a), { x: b.a.x - a.a.x, y: b.a.y - a.a.y }));

/** Cíl s odkazem v místě kurzoru (šikmá čára se měří tam, kde se na ni kliklo). */
export function targetIn(sp: SectionSpace, t: DimTarget, p: Vec2): DimTarget {
  return t.line && sp.sec ? { ...t, ref: layerTargetAt(sp.s.model, sp.sec, t.line, p).ref } : t;
}

/** Směr zvolený pro šikmé čáry; null = podle cílů. */
const chosen = (sp: SectionSpace): SectionDimOrientation | null => {
  const d = sp.s.options.slopeDimDir;
  return d === 'auto' ? null : d;
};

/** Jde řetěz tímto směrem měřit celý? */
function measures(sp: SectionSpace, chain: readonly DimTarget[], o: SectionDimOrientation): boolean {
  if (chain.some((t) => !t.dirs.includes(o))) return false;
  return (
    chain.length < 2 ||
    !chain.some((t) => t.line || t.point) ||
    chainParts(sp, chain, o, ORIGIN, 0).length > 0
  );
}

/** Směr řetězu: zvolený, pokud jde, jinak podle cílů (jádro); null = cíle spolu měřit nejde. */
export function chainDirection(sp: SectionSpace, chain: readonly DimTarget[]): SectionDimOrientation | null {
  const { sec } = sp;
  if (!sec || !chain.length) return null;
  const want = chain.some(isSloped) ? chosen(sp) : null;
  if (want && measures(sp, chain, want)) return want;
  const refs = chain.map((t) => t.ref);
  const o = naturalOrientation(sp.s.model, sec, refs);
  return o && measures(sp, chain, o) ? o : null;
}

/** Odkazy řetězu s místy na šikmých čarách srovnanými podle první. */
export const chainRefs = (
  sp: SectionSpace,
  chain: readonly DimTarget[],
  o: SectionDimOrientation,
): SectionDimRef[] => {
  const refs = chain.map((t) => t.ref);
  return sp.sec ? settlePlaces(sp.s.model, sp.sec, refs, o) : [];
};

/** Poloha čáry kóty u bodu `p`, zarovnaná na rovnoběžnou kótu poblíž (kóty 3). */
export function chainLine(
  sp: SectionSpace,
  chain: readonly DimTarget[],
  o: SectionDimOrientation,
  p: Vec2,
): SectionLineSnap {
  const { line, point } = chain[0] ?? {};
  if (o === 'aligned' && point) return snapAlongDim(sp.s.model, sp.sectionId, point, p, sp.px(DIM_SNAP_PX));
  if (o === 'aligned' && line) return snapAlignedDim(sp.s.model, sp.sectionId, line, p, sp.px(DIM_SNAP_PX));
  const { sec } = sp;
  const ats = sec ? chainRefs(sp, chain, o).flatMap((r) => sectionRefCoord(sp.s.model, sec, r, o) ?? []) : [];
  const vertical = o === 'vertical';
  return alignDimLine(sp, vertical, [Math.min(...ats), Math.max(...ats)], vertical ? p.x : p.y);
}

/** Poloha čáry přímo u kurzoru, bez zarovnání (živá kóta nad dalším cílem). */
export function rawLine(chain: readonly DimTarget[], o: SectionDimOrientation, p: Vec2): number {
  const { line, point } = chain[0] ?? {};
  if (o === 'aligned' && point) return alongOffset(point, p);
  if (o === 'aligned') return line ? footOffset(line, p) : p.x;
  return o === 'vertical' ? p.x : p.y;
}

/** Úseky kótovací čáry řetězu; prázdné = některý odkaz tu měřit nejde. */
export function chainParts(
  sp: SectionSpace,
  chain: readonly DimTarget[],
  o: SectionDimOrientation,
  p: Vec2,
  offset = chainLine(sp, chain, o, p).offset,
): [Vec2, Vec2][] {
  const { sec } = sp;
  if (!sec) return [];
  const refs = chainRefs(sp, chain, o);
  const parts = refs.slice(1).map((b, i) => {
    const [first, a] = [refs[0] as SectionDimRef, refs[i] as SectionDimRef];
    const own = chainOffset(sp.s.model, sec, o, [first, a], offset);
    return sectionDimPoints(sp.s.model, sec, { orientation: o, a, b, offset: own });
  });
  return parts.every((x) => x) ? (parts as [Vec2, Vec2][]) : [];
}

/** Úsek od jediného cíle ke kurzoru, na celé mm. */
export function openPart(
  sp: SectionSpace,
  t: DimTarget,
  o: SectionDimOrientation,
  p: Vec2,
): [Vec2, Vec2] | null {
  if (o === 'aligned' && t.point?.dir) return openAlong(t.point, t.point.dir, p);
  if (o === 'aligned' && t.line) {
    const { a, b } = t.line;
    const d = { x: b.x - a.x, y: b.y - a.y };
    const k = ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / (d.x ** 2 + d.y ** 2);
    return [{ x: a.x + k * d.x, y: a.y + k * d.y }, p];
  }
  const at = sp.sec && sectionRefCoord(sp.s.model, sp.sec, t.ref, o);
  if (at === null || at === undefined) return null;
  const to = at + Math.round((o === 'vertical' ? p.y : p.x) - at);
  const point = (v: number): Vec2 => (o === 'vertical' ? { x: p.x, y: v } : { x: v, y: p.y });
  return [point(at), point(to)];
}

/** Zvýrazněný cíl: kus čáry kolem kurzoru, na každou stranu `reach` mm. */
export function targetMark(t: DimTarget, m: Vec2, reach: number): [Vec2, Vec2] {
  if (t.point) return pointMark(t.point, reach);
  if (isLeaning(t) && t.line) {
    const { line } = t;
    const at = (u: number): Vec2 => ({ x: u, y: lineZ(line, u) });
    return [at(Math.max(line.a.x, m.x - reach)), at(Math.min(line.b.x, m.x + reach))];
  }
  if (t.dirs[0] === 'vertical')
    return [
      { x: Math.max(t.a.x, m.x - reach), y: t.a.y },
      { x: Math.min(t.b.x, m.x + reach), y: t.b.y },
    ];
  return [
    { x: t.a.x, y: Math.max(t.a.y, m.y - reach) },
    { x: t.b.x, y: Math.min(t.b.y, m.y + reach) },
  ];
}

/** Místo kliknutí na cíli. */
export function spotOn(t: DimTarget, p: Vec2): Vec2 {
  if (t.point) return t.point.at;
  if (t.line && isLeaning(t)) return { x: p.x, y: lineZ(t.line, p.x) };
  return t.dirs[0] === 'vertical' ? { x: p.x, y: t.a.y } : { x: t.a.x, y: p.y };
}

export const sameRef = (a: DimTarget, b: DimTarget): boolean =>
  !!a.line && JSON.stringify(a.ref) === JSON.stringify(b.ref);
