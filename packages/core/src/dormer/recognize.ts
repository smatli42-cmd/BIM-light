// Složit zpět na vikýř, 1. krok (docs/navrh-podkrovi-detaily.md 4): díly pultového vikýře podle tvaru a polohy, bez
// uložené paměti – funguje i na vikýř odpojený dřív nebo sestavený ručně. Hledá se od střechy vikýře: má jeden okap,
// leží nad otvorem v hlavní střeše a pod ní stojí čelo a dvě bočnice. Jen čte model.
import type { Ceiling } from '../ceiling/types.ts';
import { intersectPolys, planePolygon, polygonsArea } from '../covering/polygon.ts';
import { cross, dist, dot, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { sameData } from '../model/same.ts';
import type { Model } from '../model/types.ts';
import { roofEdgeLines, type EdgeLine } from '../roof/edge-lines.ts';
import { roofGeometry } from '../roof/planes.ts';
import { allRoofs, findRoof } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { LOOK, whyNot, type Candidate } from './missing.ts';
import { PART_NAMES, partTitle } from './part-names.ts';
import { insidePoly } from '../roof-frame/spec.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import type { Wall } from '../wall/types.ts';

/** O kolik smí být ručně posunutý díl jinde, aby se ještě poznal (mm). */
export const NEAR = 300;

export interface DormerPieces {
  readonly main: Roof;
  /** Okapová hrana hlavní střechy, v jejíž rovině vikýř stojí. */
  readonly edge: EdgeLine;
  readonly edgeIndex: number;
  readonly roof: Roof;
  /** Hrana okapu v obrysu střechy vikýře. */
  readonly eave: number;
  readonly front: Wall;
  readonly cheekA: Wall;
  readonly cheekB: Wall;
  readonly hole: SlabOpening;
}

/** Souřadnice podél okapu hlavní střechy a od něj do střechy. */
export const along = (e: EdgeLine, p: Vec2) => dot(e.d, p) - dot(e.d, e.a);
export const inward = (e: EdgeLine, p: Vec2) => dot(e.n, p) - e.c;

const centre = (pts: readonly Vec2[]): Vec2 => ({
  x: pts.reduce((s, p) => s + p.x, 0) / (pts.length || 1),
  y: pts.reduce((s, p) => s + p.y, 0) / (pts.length || 1),
});
const overlap = (a: readonly Vec2[], b: readonly Vec2[]) =>
  polygonsArea(intersectPolys(planePolygon(a), planePolygon(b)));

/** Otvory v ploše střechy, které nepatří generátoru ani střešnímu oknu. */
const freeHoles = (m: Model) => Object.values(m.slabOpenings).filter((o) => !o.generator && !o.roofPlace);

/** Nejmenší podíl společné plochy, aby otvor nebo podhled patřil ke střeše vikýře (komín a prostup jsou menší). */
const FIT = 0.3;
const fit = (a: readonly Vec2[], b: readonly Vec2[]) =>
  overlap(a, b) / Math.max(polygonsArea(planePolygon(a)), polygonsArea(planePolygon(b)), 1);

/** Otvor, který nejlíp sedí pod střechu vikýře; jen ve střeše (`mainId` = v této). */
const holeUnder = (m: Model, roof: Roof, mainId?: Id): SlabOpening | undefined =>
  freeHoles(m)
    .filter((o) => (mainId ? o.hostIds.includes(mainId) : o.hostIds.some((h) => findRoof(m, h))))
    .map((o) => ({ o, share: fit(o.outline, roof.outline) }))
    .sort((a, b) => b.share - a.share)
    .find((x) => x.share > FIT)?.o;

/** Pultová střecha o čtyřech hranách s jediným okapem; vrátí číslo okapu, jinak −1. */
function shedEave(r: Roof): number {
  const slopes = r.edges.flatMap((e, i) => (e.kind === 'gable' ? [] : [i]));
  return r.outline.length === 4 && slopes.length === 1 ? (slopes[0] as number) : -1;
}

interface Found {
  readonly roof: Roof;
  readonly main: Roof;
  readonly edgeIndex: number;
}

/** Hlavní střecha pod střechou vikýře a hrana její roviny. */
function hostOf(m: Model, roof: Roof): Found | null {
  const eave = roofEdgeLines(roof)[shedEave(roof)];
  if (!eave) return null;
  const hosts = [roof.joinRoof?.roofId, ...(holeUnder(m, roof)?.hostIds ?? [])];
  const main = hosts.map((h) => findRoof(m, h ?? '')).find((r) => !!r);
  if (!main || main.id === roof.id) return null;
  const g = roofGeometry(m, main);
  const c = centre(roof.outline);
  const same = g.edges.flatMap((e, i) => (!e.gable && dot(e.d, eave.d) > 0.9999 ? [i] : []));
  const at = (i: number, p: Vec2) => g.planes.some((q) => q.edge === i && insidePoly(p, q.polygon));
  const edgeIndex = same.find((i) => at(i, c)) ?? (same.length === 1 ? same[0] : undefined);
  return edgeIndex === undefined ? null : { roof, main, edgeIndex };
}

/** Body dílu v půdorysu: čára stěny, obrys střechy, otvoru nebo podhledu. */
function pointsOf(m: Model, id: Id): readonly Vec2[] {
  const e = m.elements[id];
  if (e?.category === 'wall') return e.path.kind === 'line' ? [e.path.start, e.path.end] : [];
  if (e?.category === 'roof') return e.outline;
  const c: Ceiling | undefined = m.ceilings[id];
  return m.slabOpenings[id]?.outline ?? (c?.outline.kind === 'own' ? c.outline.points : []);
}

/** Odpojená střecha vikýře, ke které díl `id` patří. */
function dormerRoofOf(m: Model, id: Id, near = NEAR): Found | null {
  const roofs = allRoofs(m).filter((r) => !r.generator && shedEave(r) >= 0);
  const own = roofs.find((r) => r.id === id);
  if (own) return hostOf(m, own);
  const pts = pointsOf(m, id);
  if (!pts.length) return null;
  const inside = (r: Roof) => {
    // Otvor sahá i pod přesah před čelem, podhled nekončí až u zadní hrany.
    if (!m.elements[id]) return fit(pts, r.outline) > FIT;
    const lines = roofEdgeLines(r);
    return pts.every((p) => lines.every((l) => inward(l, p) > -near));
  };
  const wall = m.elements[id];
  if (wall?.category === 'wall' && !wall.roofAttach && !wall.roofBase) return null;
  const attached = wall?.category === 'wall' ? wall.roofAttach?.roofId : undefined;
  const hit = roofs.find((r) => r.id === attached) ?? roofs.filter(inside).find((r) => hostOf(m, r));
  return hit ? hostOf(m, hit) : null;
}

/**
 * Volné rovné stěny vikýře: vršek drží na jeho střeše, nebo spodek stojí na hlavní. Nadezdívka pod čelem ani příčka
 * v podkroví nic z toho nemá, za díl vikýře se nevezme.
 */
const isUnder = (e: Wall, roof: Roof, main: Roof): boolean =>
  e.roofAttach ? e.roofAttach.roofId === roof.id : e.roofBase?.roofId === main.id;

/** Volné rovné stěny podlaží se stejnou variantou jako střecha vikýře. */
const freeWalls = (m: Model, roof: Roof): Wall[] =>
  Object.values(m.elements).filter(
    (e): e is Wall =>
      e.category === 'wall' &&
      !e.generator &&
      e.path.kind === 'line' &&
      e.storeyId === roof.storeyId &&
      sameData(e.variant, roof.variant),
  );

/** Je díl `id` kusem něčeho, co vypadá jako odpojený vikýř? Podle toho se nabídne složení. */
export function maybeDormerPart(m: Model, id: Id): boolean {
  const e = m.elements[id];
  if ((e ?? m.slabOpenings[id] ?? m.ceilings[id])?.generator) return false;
  if (e?.category === 'wall' && e.roofBase) return true;
  return !!dormerRoofOf(m, id);
}

interface Nearest {
  readonly wall: Wall | undefined;
  readonly all: readonly Candidate[];
}

/** „Chybí čelo vikýře, otvor v hlavní střeše“ a u stěn, proč ta na jejich místě neplatí. */
function missingText(
  m: Model,
  roofId: Id,
  walls: Readonly<Record<'front' | 'cheekA' | 'cheekB', Nearest>>,
  noHole: boolean,
  near: number,
): string {
  const lost = (['front', 'cheekA', 'cheekB'] as const).filter((k) => !walls[k].wall);
  const names = [...lost.map((k) => PART_NAMES[k]), ...(noHole ? [PART_NAMES.hole] : [])];
  const why = lost.flatMap((k) => {
    const text = whyNot(m, roofId, walls[k].all, near);
    return text ? [`${partTitle(k)}: ${text}`] : [];
  });
  return [`Chybí ${names.join(', ')}`, ...why].join('. ');
}

/**
 * Najde díly vikýře, ke kterému patří `id`; text = proč to nejde. Levá a pravá je při pohledu na čelo zvenku.
 * `near` = jak daleko od kraje střechy vikýře smí stěna stát (mm).
 */
export function dormerPieces(m: Model, id: Id, near = NEAR): DormerPieces | string {
  if ((m.elements[id] ?? m.slabOpenings[id] ?? m.ceilings[id])?.generator)
    return 'Díl už patří vikýři nebo jinému generátoru, skládat není co';
  const found = dormerRoofOf(m, id, near);
  if (!found)
    return 'Chybí střecha vikýře: nad vybraným dílem není samostatná pultová střecha nad otvorem v hlavní střeše';
  const { roof, main, edgeIndex } = found;
  const edge = roofGeometry(m, main).edges[edgeIndex] as EdgeLine;
  const ss = roof.outline.map((p) => along(edge, p));
  const vs = roof.outline.map((p) => inward(edge, p));
  const [s0, s1, v0, v1] = [Math.min(...ss), Math.max(...ss), Math.min(...vs), Math.max(...vs)];
  const walls = freeWalls(m, roof).map((w) => {
    const [a, b] = [w.path.start, w.path.end];
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const across = Math.abs(cross(norm(sub(b, a)), edge.d));
    return { w, across, length: dist(a, b), s: along(edge, mid), v: inward(edge, mid) };
  });
  const nearest = (score: (x: (typeof walls)[number]) => number | null): Nearest => {
    const all = walls.flatMap((x) => {
      const d = score(x);
      return d !== null && d <= LOOK ? [{ w: x.w, d, length: x.length }] : [];
    });
    const fits = all.filter((x) => x.d <= near && isUnder(x.w, roof, main)).sort((a, b) => a.d - b.d);
    return { wall: fits[0]?.w, all };
  };
  const front = nearest((x) =>
    x.across < 0.02 && x.length < s1 - s0 + 2 * near && x.s > s0 && x.s < s1 ? Math.abs(x.v - v0) : null,
  );
  const cheek = (s: number) =>
    nearest((x) => (x.across > 0.98 && x.v > v0 - near && x.v < v1 + near ? Math.abs(x.s - s) : null));
  const [cheekA, cheekB] = [cheek(s0), cheek(s1)];
  const hole = holeUnder(m, roof, main.id);
  if (!front.wall || !cheekA.wall || !cheekB.wall || !hole)
    return missingText(m, roof.id, { front, cheekA, cheekB }, !hole, near);
  const own = { front: front.wall, cheekA: cheekA.wall, cheekB: cheekB.wall };
  return { main, edge, edgeIndex, roof, eave: shedEave(roof), ...own, hole };
}
