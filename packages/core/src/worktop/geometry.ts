// Geometrie pracovní desky ze skříněk pod ní (navrh-editor-skrine 7.2 bod 4, Rozhodl Code E4e 1–3):
// skříňky stejného natočení, jejichž hloubky se překrývají, tvoří řadu – deska jde přes celou řadu i přes
// mezery (myčka mezi skříňkami). Řady různého natočení se sjednotí (kuchyň do L). Přesah vpředu a vzadu
// u každé řady, vlevo a vpravo jen na volném konci (konec u jiné řady – roh – přesah nemá). Spodní líc =
// horní líc nejvyšší skříňky. Spoje dělí desku na kusy kolmo na osu první skříňky.
import { cabinetBox, cabinetFrame, toLocal, toPlan, type CabinetFrame } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { intersectPolys, union, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { roundRing } from './corners.ts';
import { junctionEnds, junctionRegions, type JunctionEnd } from './junctions.ts';
import { runs, withOverhang, type Run } from './runs.ts';
import type { Worktop } from './types.ts';

const BIG = 1e6;

export interface WorktopPiece {
  /** Pořadí kusu od levého konce (1, 2…). */
  readonly index: number;
  readonly outline: readonly PlanePolygon[];
  /** Přířez: rozměr po ose první skříňky a napříč (obálka kusu). */
  readonly length: number;
  readonly width: number;
}

export interface WorktopGeometry {
  /** Soustava první skříňky (osa spojů). */
  readonly axis: CabinetFrame;
  readonly outline: readonly PlanePolygon[];
  /** Spodní a horní líc nad ±0 (mm). */
  readonly z0: number;
  readonly z1: number;
  readonly pieces: readonly WorktopPiece[];
  /** Čáry spojů v půdorysu (napříč deskou). */
  readonly joints: readonly { readonly a: Vec2; readonly b: Vec2 }[];
}

export const worktopCabinets = (m: Model, w: Worktop): Cabinet[] =>
  w.cabinetIds.map((id) => m.cabinets?.[id]).filter((c): c is Cabinet => !!c);

/** Část obrysu mezi x0 a x1 po ose a její rozsah napříč (v soustavě osy). */
function slice(outline: readonly PlanePolygon[], axis: CabinetFrame, x0: number, x1: number) {
  const strip = [
    toPlan(axis, x0, -BIG),
    toPlan(axis, x1, -BIG),
    toPlan(axis, x1, BIG),
    toPlan(axis, x0, BIG),
  ];
  const part = intersectPolys(outline, [{ outer: strip, holes: [] }]);
  const ys = part.flatMap((p) => p.outer.map((q) => toLocal(axis, q).y));
  return { part, y0: ys.length ? Math.min(...ys) : 0, y1: ys.length ? Math.max(...ys) : 0 };
}

/** Polohy spojů od levého konce, které leží uvnitř desky. */
function cutsOf(outline: readonly PlanePolygon[], axis: CabinetFrame, joints: readonly number[]) {
  const xs = outline.flatMap((p) => p.outer.map((q) => toLocal(axis, q).x));
  const [lo, hi] = [Math.min(...xs), Math.max(...xs)];
  const cuts = [...new Set(joints)].filter((j) => j > 1 && j < hi - lo - 1).sort((a, b) => a - b);
  return { lo, hi, xs: cuts.map((j) => lo + j) };
}

function pieces(
  outline: readonly PlanePolygon[],
  axis: CabinetFrame,
  joints: readonly number[],
): WorktopPiece[] {
  const { lo, hi, xs } = cutsOf(outline, axis, joints);
  const edges = [lo, ...xs, hi];
  return edges.slice(1).flatMap((x1, i) => {
    const x0 = edges[i] as number;
    // Krajní pás přesahuje okraj desky: pás přesně po okraji dal u natočené desky prázdný průnik (RD-59).
    const s = slice(outline, axis, i ? x0 : x0 - 1, i + 2 < edges.length ? x1 : x1 + 1);
    if (!s.part.length) return [];
    return [{ index: i + 1, outline: s.part, length: Math.round(x1 - x0), width: Math.round(s.y1 - s.y0) }];
  });
}

function jointLines(outline: readonly PlanePolygon[], axis: CabinetFrame, joints: readonly number[]) {
  return cutsOf(outline, axis, joints).xs.flatMap((x) => {
    const s = slice(outline, axis, x - 0.5, x + 0.5);
    return s.part.length ? [{ a: toPlan(axis, x, s.y0), b: toPlan(axis, x, s.y1) }] : [];
  });
}

function compute(m: Model, w: Worktop): WorktopGeometry | null {
  const cabs = worktopCabinets(m, w);
  if (!cabs.length) return null;
  const rs = runs(m, cabs);
  const axis = cabinetFrame(m, cabs[0] as Cabinet);
  const sharp = union(
    [],
    rs.map((r) => withOverhang(r, rs, w)),
  );
  // Zaoblené rohy (PM5-10): uložené v soustavě první skříňky, jdou se skříňkami.
  const corners = (w.corners ?? []).map((c) => ({ at: toPlan(axis, c.x, c.y), radius: c.radius }));
  const outline = corners.length
    ? sharp.map((p) => ({ outer: roundRing(p.outer, corners), holes: p.holes }))
    : sharp;
  const z0 = Math.max(
    ...cabs.map((c) => {
      const k = cabinetBox(c);
      return cabinetFrame(m, c).z0 + k.z + k.dz;
    }),
  );
  return {
    axis,
    outline,
    z0,
    z1: z0 + w.thickness,
    ...split(rs, outline, axis, w),
  };
}

const parallel = (a: CabinetFrame, b: CabinetFrame) => Math.abs(a.ex.x * b.ey.x + a.ex.y * b.ey.y) < 1e-6;

/**
 * Kusy a spáry: bez spoje v rohu dělí desku jen spoje kolmo na osu. Se spojem (E4f / 2) je každá část mezi
 * spoji rohu zvlášť; spoje po ose dělí jen části rovnoběžné s osou, ostatní jsou jeden kus (rozměr po své řadě).
 */
function split(rs: readonly Run[], outline: readonly PlanePolygon[], axis: CabinetFrame, w: Worktop) {
  const parts = junctionRegions(rs, w);
  if (!parts) return { pieces: pieces(outline, axis, w.joints), joints: jointLines(outline, axis, w.joints) };
  const areas = parts.regions.map((g) => ({ ...g, area: intersectPolys(outline, g.area) }));
  const along = (g: { frame: CabinetFrame }) => parallel(g.frame, axis);
  const all = areas.flatMap((g) => (along(g) ? pieces(g.area, axis, w.joints) : pieces(g.area, g.frame, [])));
  return {
    pieces: all.map((pc, i) => ({ ...pc, index: i + 1 })),
    joints: [...areas.filter(along).flatMap((g) => jointLines(g.area, axis, w.joints)), ...parts.seams],
  };
}

/** Osa desky a rozsah po ní, od jehož levého konce se měří spoje (celá deska, u spoje v rohu její první díl). */
export function worktopJointRange(m: Model, w: Worktop) {
  const g = compute(m, w);
  if (!g) return null;
  const parts = junctionRegions(runs(m, worktopCabinets(m, w)), w);
  const own = parts?.regions.find((r) => parallel(r.frame, g.axis));
  const { lo, hi } = cutsOf(own ? intersectPolys(g.outline, own.area) : g.outline, g.axis, []);
  return { axis: g.axis, lo, hi };
}

/** Délka rozsahu, na kterém se měří spoje. */
export function worktopJointSpan(m: Model, w: Worktop): number {
  const r = worktopJointRange(m, w);
  return r ? r.hi - r.lo : 0;
}

const cache = new WeakMap<Model, Map<string, WorktopGeometry | null>>();

/** Geometrie desky (jednou na verzi modelu); null = deska bez skříněk. */
export function worktopGeometry(m: Model, w: Worktop): WorktopGeometry | null {
  if (m.worktops?.[w.id] !== w) return compute(m, w);
  let byId = cache.get(m);
  if (!byId) cache.set(m, (byId = new Map()));
  if (!byId.has(w.id)) byId.set(w.id, compute(m, w));
  return byId.get(w.id) ?? null;
}

export const allWorktops = (m: Model): Worktop[] => Object.values(m.worktops ?? {});

/** Konce řad desky, které jde spojit (pokos / na tupo), s uloženým druhem spoje. */
export const worktopJunctionEnds = (m: Model, w: Worktop): JunctionEnd[] =>
  junctionEnds(runs(m, worktopCabinets(m, w)), w);
