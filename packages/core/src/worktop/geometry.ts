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
import type { Worktop } from './types.ts';

const BIG = 1e6;

/** Obdélník v lokální soustavě řady (x po čele, y dozadu). */
interface Run {
  readonly frame: CabinetFrame;
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}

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

const angleKey = (a: number) => (((Math.round(a * 100) / 100) % 360) + 360) % 360;

/** Obálka skříně v soustavě `f` (x0..x1 po čele, y0..y1 do hloubky). */
function boxIn(m: Model, c: Cabinet, f: CabinetFrame) {
  const own = cabinetFrame(m, c);
  const k = cabinetBox(c);
  const [a, b] = [toPlan(own, k.x, k.y), toPlan(own, k.x + k.dx, k.y + k.dy)].map((p) => toLocal(f, p)) as [
    Vec2,
    Vec2,
  ];
  return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) };
}

/** Řady skříněk: stejné natočení a překrývající se hloubka. */
function runs(m: Model, cabs: readonly Cabinet[]): Run[] {
  const byAngle = new Map<number, Cabinet[]>();
  for (const c of cabs) byAngle.set(angleKey(c.angle), [...(byAngle.get(angleKey(c.angle)) ?? []), c]);
  return [...byAngle.values()].flatMap((list) => {
    const frame = cabinetFrame(m, list[0] as Cabinet);
    const boxes = list.map((c) => boxIn(m, c, frame)).sort((a, b) => a.y0 - b.y0);
    const out: Run[] = [];
    for (const k of boxes) {
      const last = out[out.length - 1];
      if (last && k.y0 < last.y1 - 1)
        out[out.length - 1] = {
          frame,
          x0: Math.min(last.x0, k.x0),
          x1: Math.max(last.x1, k.x1),
          y0: Math.min(last.y0, k.y0),
          y1: Math.max(last.y1, k.y1),
        };
      else out.push({ frame, ...k });
    }
    return out;
  });
}

const runRing = (r: Run, x0 = r.x0, y0 = r.y0, x1 = r.x1, y1 = r.y1): Vec2[] => [
  toPlan(r.frame, x0, y0),
  toPlan(r.frame, x1, y0),
  toPlan(r.frame, x1, y1),
  toPlan(r.frame, x0, y1),
];

/**
 * Konec řady (x = `at`) je volný, když neleží v pásu hloubky jiné řady – konec v rohu kuchyně do L leží
 * v pásu druhé řady (u stěny nebo na ní), tam se boční přesah nedává.
 */
function freeEnd(r: Run, others: readonly Run[], at: number): boolean {
  const ends = [toPlan(r.frame, at, r.y0), toPlan(r.frame, at, r.y1)];
  return others.every((o) =>
    ends.some((p) => {
      const y = toLocal(o.frame, p).y;
      return y < o.y0 - 1 || y > o.y1 + 1;
    }),
  );
}

/**
 * O kolik prodloužit konec řady v rohu (konec v pásu jiné řady), aby zadní přesah obešel roh bez zubu: až
 * k zadní hraně druhé řady včetně jejího přesahu vzadu (připomínka uživatele 2026-12-13). Bez přesahu vzadu 0.
 */
function cornerReach(r: Run, others: readonly Run[], at: number, dir: 1 | -1, back: number): number {
  if (back <= 0) return 0;
  const p = toPlan(r.frame, at, r.y1);
  let reach = 0;
  for (const o of others) {
    const y0 = toLocal(o.frame, p).y;
    const d = toLocal(o.frame, toPlan(r.frame, at + dir, r.y1)).y - y0;
    if (Math.abs(d) < 0.5 || y0 < o.y0 - 1 || y0 > o.y1 + 1) continue;
    const t = (o.y1 + back - y0) / d;
    if (t > 0) reach = Math.max(reach, t);
  }
  return reach;
}

function withOverhang(r: Run, all: readonly Run[], w: Worktop): Vec2[] {
  const o = w.overhang;
  const others = all.filter((x) => x !== r);
  const freeL = freeEnd(r, others, r.x0);
  const freeR = freeEnd(r, others, r.x1);
  const left = freeL ? o.left : cornerReach(r, others, r.x0, -1, o.back);
  const right = freeR ? o.right : cornerReach(r, others, r.x1, 1, o.back);
  return runRing(r, r.x0 - left, r.y0 - o.front, r.x1 + right, r.y1 + o.back);
}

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
    const s = slice(outline, axis, x0, x1);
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
    pieces: pieces(outline, axis, w.joints),
    joints: jointLines(outline, axis, w.joints),
  };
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
