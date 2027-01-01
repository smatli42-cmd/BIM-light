// Tělesa hran podhledu (P4): desky čel a kaslíků, LED pásek, profily a lišty z průřezu (edge-profile.ts) taženého po
// řetězu hrany. Kolmé desky jsou hranoly, šikmé a oblé tvary sítě. Půdorys, řez, 3D i IFC berou totéž.
import { intersectPolys, unionAll, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec3 } from '../covering/frame.ts';
import { triangulateShape } from '../geometry/triangulate-rings.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { facesMesh } from '../mesh/crease.ts';
import { outwardMesh } from '../mesh/check.ts';
import type { TriMesh } from '../mesh/types.ts';
import type { Model } from '../model/types.ts';
import { chainStrip, offsetChain, type Chain } from './edge-chain.ts';
import { slantedBoard } from './rises.ts';
import type { EdgePart, EdgePartRole, XZ } from './edge-path.ts';
import { edgeProfile, type EdgeProfile } from './edge-profile.ts';
import { ceilingRuns, SAME, type EdgeRun } from './edges.ts';
import { signedArea } from '../slab/geometry.ts';
import { ceilingThickness } from './library.ts';
import { minus } from './minus.ts';
import { panelGrid, slats } from './panel-grid.ts';
import { boardCutouts } from '../ceiling-fixture/place.ts';
import { solvedCeiling, solvedCeilings, type CeilingRegion, type CeilingSolved } from './solve.ts';
import type { CeilingType } from './types.ts';

/** Těleso hrany: hranol (půdorys a výšky nad ±0,000), nebo síť. */
export interface CeilingFace {
  readonly role: EdgePartRole;
  readonly levelId: Id;
  readonly upper: EdgeRun['upper'];
  readonly edgeTypeId: Id;
  readonly polygons: readonly PlanePolygon[];
  readonly z0: number;
  readonly z1: number;
  readonly mesh?: TriMesh;
  /** Skladba, ze které je deska čela. */
  readonly type: CeilingType;
}

const regionOf = (s: CeilingSolved | null, levelId: Id): CeilingRegion | undefined =>
  s?.regions.find((r) => r.levelId === levelId);

/** Celistvá deska, ze které jde čelo udělat. */
const joined = (t: CeilingType) => !t.panel || t.panel.kind === 'perforated';
/** Deska čela je ze sádrokartonu nižší strany; kazety a lamely ho berou z vyšší, když to jde. */
const faceType = (low: CeilingType, high: CeilingType | undefined): CeilingType =>
  !joined(low) && high && joined(high) ? high : low;

/** Úsek s průřezem a skladbou čela. */
export interface ProfiledRun {
  readonly run: EdgeRun;
  readonly profile: EdgeProfile;
  readonly type: CeilingType;
  readonly low: CeilingRegion;
}

const cache = new WeakMap<Model, Map<Id, readonly ProfiledRun[]>>();

export function profiledRuns(m: Model, s: CeilingSolved): readonly ProfiledRun[] {
  const known = cache.get(m) ?? new Map<Id, readonly ProfiledRun[]>();
  cache.set(m, known);
  const hit = known.get(s.ceiling.id);
  if (hit) return hit;
  const list = ceilingRuns(m, s).flatMap((run): ProfiledRun[] => {
    const low = regionOf(s, run.levelId);
    if (!low) return [];
    const high = run.upper && regionOf(solvedCeiling(m, run.upper.ceilingId), run.upper.levelId);
    const type = faceType(low.type, high?.type);
    const sizes = {
      dz: run.top - run.bottom,
      low: low.top - low.bottom,
      face: ceilingThickness(type),
      high: high ? high.top - high.bottom : 0,
    };
    const { profileId } = run.type;
    return [{ run, type, low, profile: edgeProfile(run.type, sizes, m.profiles[profileId ?? '']) }];
  });
  known.set(s.ceiling.id, list);
  return list;
}

/** Průřez proti směru hodin bez bodů uprostřed rovné strany (víko i plášť pak mají tytéž hrany). */
function cleaned(section: readonly XZ[]): XZ[] {
  const at = (i: number) => section[(i + section.length) % section.length] as XZ;
  const turn = (i: number) => {
    const [p, q, r] = [at(i - 1), at(i), at(i + 1)];
    return (q.x - p.x) * (r.z - q.z) - (q.z - p.z) * (r.x - q.x);
  };
  const out = section.filter((_, i) => Math.abs(turn(i)) > 1e-6);
  return signedArea(out.map((q) => ({ x: q.x, y: q.z }))) < 0 ? out.reverse() : out;
}

/** Průřez tažený po řetězu: v každém bodě obrys průřezu, mezi nimi pláště, na volných koncích víka. */
export function sweep(c: Chain, shape: readonly XZ[], bottom: number): TriMesh {
  const section = cleaned(shape);
  const rings = section.map((q) => offsetChain(c, q.x).map((p): Vec3 => ({ ...p, z: bottom + q.z })));
  const n = c.points.length;
  const at = (k: number, i: number) => rings[k % section.length]?.[i % n] as Vec3;
  const faces: Vec3[][] = [];
  for (let i = 0; i < (c.closed ? n : n - 1); i++)
    section.forEach((_, k) => faces.push([at(k, i), at(k, i + 1), at(k + 1, i + 1), at(k + 1, i)]));
  if (!c.closed) {
    const flat = section.map((q): Vec2 => ({ x: q.x, y: q.z }));
    for (const t of triangulateShape(flat)) {
      const [a, b, d] = signedArea(t.map((i) => flat[i] as Vec2)) > 0 ? t : [t[0], t[2], t[1]];
      faces.push([at(a, 0), at(b, 0), at(d, 0)]);
      faces.push([at(a, n - 1), at(d, n - 1), at(b, n - 1)]);
    }
  }
  return outwardMesh(facesMesh(faces));
}

function bodies(p: ProfiledRun, part: EdgePart): CeilingFace {
  const { run, type, low } = p;
  const base = {
    ...{ role: part.role, levelId: run.levelId, upper: run.upper, type },
    edgeTypeId: run.type.id,
  };
  if ('points' in part) {
    const zs = part.points.map((q) => run.bottom + q.z);
    const mesh = sweep(run.chain, part.points, run.bottom);
    return { ...base, polygons: [], z0: Math.min(...zs), z1: Math.max(...zs), mesh };
  }
  if (run.slant) {
    const [h0, h1] = run.slant;
    const mesh = slantedBoard(run.chain, part, run.bottom, run.slant);
    return { ...base, polygons: [], z0: run.bottom, z1: run.bottom + Math.max(h0, h1), mesh };
  }
  const strip = chainStrip(run.chain, part.x0, part.x1);
  return {
    ...base,
    // Kaslík se nevejde za protější okraj úzké plochy.
    polygons: part.x1 <= 0 ? intersectPolys(low.polygons, strip) : strip,
    z0: run.bottom + part.z0,
    z1: run.bottom + part.z1,
  };
}

/** Tělesa všech hran podhledu; kusy stejné výšky a druhu spojené přes pokosy. */
export function ceilingFaces(m: Model, s: CeilingSolved): CeilingFace[] {
  const out: CeilingFace[] = [];
  const known = new Map<string, number>();
  for (const p of profiledRuns(m, s))
    for (const part of p.profile.parts) {
      const x = bodies(p, part);
      if (x.mesh || (x.z1 - x.z0 >= SAME && x.polygons.length)) {
        const key = [x.role, x.levelId, x.upper?.ceilingId, x.upper?.levelId, x.edgeTypeId, x.type.id];
        const id = [...key, Math.round(x.z0 * 10), Math.round(x.z1 * 10)].join('|');
        const i = x.mesh ? undefined : known.get(id);
        const was = i === undefined ? undefined : out[i];
        if (was && i !== undefined) out[i] = { ...was, polygons: unionAll(was.polygons, x.polygons) };
        else {
          if (!x.mesh) known.set(id, out.length);
          out.push(x);
        }
      }
    }
  return out;
}

/** Desky podhledu: lamely po jedné s mezerami, jinak celá plocha úrovně. */
export const ceilingBoards = (m: Model, s: CeilingSolved): CeilingRegion[] =>
  boardAreas(m, s).map((r) => {
    const grid = r.type.panel?.kind === 'slat' ? panelGrid(s, r.levelId) : null;
    return grid ? { ...r, polygons: slats(grid, r.polygons) } : r;
  });

/** Plochy desek ve skutečné velikosti: vyšší deska sahá nad kaslík, u šikmého čela začíná až za ním; bez otvorů pro zařízení. */
export function boardAreas(m: Model, s: CeilingSolved): CeilingRegion[] {
  const all = solvedCeilings(m)
    .filter((x) => x.ceiling.storeyId === s.ceiling.storeyId)
    .flatMap((x) => profiledRuns(m, x === s || x.ceiling.id !== s.ceiling.id ? x : s));
  return s.regions.flatMap((r) => {
    let polygons: readonly PlanePolygon[] = r.polygons;
    for (const { run, profile, low } of all) {
      if (low === r && profile.lo < 0) polygons = minus(polygons, chainStrip(run.chain, profile.lo, 0));
      const above = run.upper?.ceilingId === s.ceiling.id && run.upper.levelId === r.levelId;
      if (!above || !profile.hi) continue;
      const strip = chainStrip(run.chain, Math.min(0, profile.hi), Math.max(0, profile.hi));
      polygons =
        profile.hi < 0 ? unionAll(polygons, intersectPolys(low.polygons, strip)) : minus(polygons, strip);
    }
    polygons = minus(polygons, boardCutouts(m, s.ceiling.id, r.levelId));
    return polygons.length ? [{ ...r, polygons }] : [];
  });
}

/** Čáry hrany v půdorysu: obrys, krček (rub kaslíku) a LED pásek, soustředné s obrysem. */
export function edgeLines({ run, profile }: ProfiledRun): {
  readonly closed: boolean;
  readonly edge: readonly Vec2[];
  readonly neck: readonly Vec2[] | null;
  readonly led: readonly Vec2[] | null;
} {
  const line = (x: number | null) =>
    x === null
      ? null
      : offsetChain(run.chain, x).filter((p, i, l) => i === 0 || dist(p, l[i - 1] as Vec2) > 1e-6);
  return {
    closed: run.chain.closed,
    edge: run.chain.points,
    neck: line(profile.neck),
    led: line(profile.led),
  };
}

/** Čára podhledu v půdorysu: z ní kreslí půdorys a za ni se podhled a jeho hrana vybírá. */
export interface PlanLine {
  readonly key: 'ceiling.edge' | 'ceiling.neck' | 'ceiling.led';
  readonly role: string;
  readonly points: readonly Vec2[];
  readonly closed: boolean;
}

export function planLines(p: ProfiledRun): PlanLine[] {
  const { closed, edge, neck, led } = edgeLines(p);
  const line = (key: PlanLine['key'], role: string, points: readonly Vec2[] | null): PlanLine[] =>
    points ? [{ key, role, points, closed }] : [];
  return [
    ...line('ceiling.edge', 'okraj podhledu', p.run.place === 'edge' ? edge : null),
    ...line('ceiling.neck', 'rub kaslíku podhledu', neck),
    ...line('ceiling.led', 'LED pásek podhledu', led),
  ];
}
