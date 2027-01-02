// Čáry, na které jde v řezu délková kóta mimo úrovně a boky: hranice vrstev stěny, desky a střechy a líce šikmé
// střechy (přání z fronty 1. 1. 2027; Revit Aligned Dimension na vrstvy skladby, Archicad kóta podél šikminy). Berou se
// z řezaných kusů kresby, takže vrstva, kterou pohled nekreslí, se ani nekótuje. Nic se neukládá (základ 4).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { slabDrainSurface } from '../flat-roof/slab.ts';
import { layerZ } from '../level-dim/layers.ts';
import type { Model } from '../model/types.ts';
import { planeZ, roofGeometry, type RoofPlane } from '../roof/planes.ts';
import { roofLayerOffsets, roofLayers } from '../roof/queries.ts';
import { roofProjection } from '../roof/section.ts';
import type { Roof } from '../roof/types.ts';
import type { CutPiece } from '../section/cut.ts';
import { sectionMemo } from '../section/drawn-model.ts';
import { atFrame, effectiveFrame, type SectionFrame } from '../section/frame.ts';
import { ringsOf } from '../section/pieces.ts';
import { shownRoofCut, shownSlabCut, shownWallCut } from '../section/shown-cut.ts';
import type { Section } from '../section/types.ts';
import { sectionElements } from '../section/visible.ts';
import { slabLayers } from '../slab-roof/layers.ts';
import type { Slab } from '../slab/types.ts';
import { withMarked } from './marked.ts';

export interface SectionLayerLine {
  readonly elementId: Id;
  /** Pořadí hranice: u stěny od referenčního líce (1 = za první vrstvou), u desky a střechy shora (0 = horní líc). */
  readonly boundary: number;
  /** Výškový pás skladby stěny; chybí = stěna s jedním pásem a ostatní prvky. */
  readonly band?: number;
  /** Konce na výkrese (u, z): zleva doprava, svislá čára zdola nahoru. */
  readonly a: Vec2;
  readonly b: Vec2;
  /** Vzdálenost k vnějšímu líci prvku (mm kolmo k čáře); 0 = čára je líc. */
  readonly inset: number;
  /** Střecha: svislá výška čáry nad referenční rovinou – společný základ kótovacích čar řady. */
  readonly rise?: number;
  /** Řez na hranici kreslí čáru vrstvy zvolenou ve skladbě (marked.ts). */
  readonly marked?: true;
}

/** Shoda polohy na výkrese (mm). */
const NEAR = 0.5;
/** Sklon čáry (změna výšky na mm délky), od kterého je šikmá a ne vodorovná. */
const SLOPED = 1e-3;

const pointsOf = (ps: readonly CutPiece[]): Vec2[] => ps.flatMap((p) => ringsOf(p.shapes).flat());

interface Box {
  readonly p: CutPiece;
  readonly u0: number;
  readonly u1: number;
  readonly z0: number;
  readonly z1: number;
}

/** Plochy vrstev stěny jako obdélníky, každá plocha zvlášť (nad a pod otvorem). */
const boxesOf = (pieces: readonly CutPiece[]): Box[] =>
  pieces.flatMap((p) =>
    p.layer === undefined || p.strip
      ? []
      : p.shapes.map(({ outer }) => {
          const [us, zs] = [outer.map((q) => q.x), outer.map((q) => q.y)];
          return {
            p,
            ...{ u0: Math.min(...us), u1: Math.max(...us) },
            ...{ z0: Math.min(...zs), z1: Math.max(...zs) },
          };
        }),
  );

/** Hranice dvou sousedních vrstev stěny, které se v řezu dotýkají; líce stěny jsou boky prvku. */
function wallLines(elementId: Id, pieces: readonly CutPiece[]): SectionLayerLine[] {
  const boxes = boxesOf(pieces);
  const edges = boxes.flatMap((x) => [x.u0, x.u1]);
  const out = new Map<string, SectionLayerLine>();
  for (const x of boxes)
    for (const y of boxes) {
      if (x.p.bandIndex !== y.p.bandIndex || (x.p.layer ?? 0) >= (y.p.layer ?? 0)) continue;
      const u = Math.abs(x.u1 - y.u0) < NEAR ? x.u1 : Math.abs(x.u0 - y.u1) < NEAR ? x.u0 : null;
      const [z0, z1] = [Math.max(x.z0, y.z0), Math.min(x.z1, y.z1)];
      if (u === null || z1 - z0 < NEAR) continue;
      const boundary = (x.p.layer ?? 0) + 1;
      const key = `${boundary}/${x.p.bandIndex ?? ''}/${Math.round(u)}`;
      const was = out.get(key);
      out.set(key, {
        ...{ elementId, boundary },
        ...(x.p.bandIndex !== undefined && { band: x.p.bandIndex }),
        a: { x: u, y: Math.min(z0, was?.a.y ?? z0) },
        b: { x: u, y: Math.max(z1, was?.b.y ?? z1) },
        inset: Math.min(u - Math.min(...edges), Math.max(...edges) - u),
      });
    }
  return [...out.values()];
}

/**
 * Vnitřní hranice vrstev desky; deska se spádem má čáru lomenou v místech, kde se láme její povrch, a nabízí i horní
 * líc: její úroveň (hrana desky) je jen nejnižší místo.
 */
function slabLines(m: Model, s: Section, slab: Slab, pieces: readonly CutPiece[]): SectionLayerLine[] {
  const n = slabLayers(m, slab).length;
  const [top, bottom] = [0, n].map((k) => layerZ(m, slab.id, k));
  if (top === null || top === undefined || bottom === null || bottom === undefined) return [];
  // Líce rovné desky jsou úrovně (level-dim); hranici dávají obě sousední vrstvy, stačí jednou.
  const known = new Set<string>();
  const fresh = (l: SectionLayerLine) => {
    const key = [l.boundary, l.a.x, l.a.y, l.b.x].map((v) => Math.round(v)).join('/');
    return !known.has(key) && !!known.add(key);
  };
  const first = slabDrainSurface(m, slab) ? 0 : 1;
  const all = Array.from({ length: Math.max(0, n - first) }, (_, i) => i + first).flatMap((boundary) => {
    const next = pieces.filter((p) => p.layer === n - boundary || p.layer === n - boundary - 1);
    return next.flatMap(({ shapes }) =>
      shapes.flatMap(({ outer }): SectionLayerLine[] => {
        const us = [...new Set(outer.map((q) => q.x))].sort((a, b) => a - b);
        const on = us.flatMap((u) => {
          const z = layerZ(m, slab.id, boundary, { s, u });
          const hit = z !== null && outer.some((q) => q.x === u && Math.abs(q.y - z) < NEAR);
          return hit ? [{ x: u, y: z }] : [];
        });
        return on.slice(1).map((b, i) => {
          const z = layerZ(m, slab.id, boundary) ?? b.y;
          return {
            ...{ elementId: slab.id, boundary, a: on[i] as Vec2, b },
            inset: Math.max(0, Math.min(top - z, z - bottom)),
          };
        });
      }),
    );
  });
  return all.filter(fresh);
}

interface PlaneCut {
  readonly roof: Roof;
  readonly plane: RoofPlane;
  /** Hloubka roviny, ve které se výška bere. */
  readonly d0: number;
  /** Hranice vrstev odspodu, které se nabízejí, s vrcholy ploch, které na nich smí ležet. */
  readonly bounds: readonly { readonly k: number; readonly points: readonly Vec2[] }[];
}

/** Čáry jedné roviny střechy: přímky z její roviny, konce podle vrcholů nakreslených ploch. */
function planeLines(m: Model, f: SectionFrame, c: PlaneCut): SectionLayerLine[] {
  const geo = roofGeometry(m, c.roof);
  const D = roofLayerOffsets(roofLayers(m, c.roof));
  const [n, low, high] = [D.length - 1, D[0] ?? 0, D.at(-1) ?? 0];
  const z = (u: number) => planeZ(geo, c.plane.edge, atFrame(f, u, c.d0));
  const slope = z(1) - z(0);
  const cos = 1 / Math.hypot(1, slope);
  return c.bounds.flatMap(({ k, points }): SectionLayerLine[] => {
    const d = D[k] ?? 0;
    const rise = d / c.plane.normal.z;
    const at = (u: number): Vec2 => ({ x: u, y: z(u) + rise });
    const us = points.filter((q) => Math.abs(at(q.x).y - q.y) * cos < NEAR).map((q) => q.x);
    const [u0, u1] = [Math.min(...us), Math.max(...us)];
    if (!(u1 - u0 > 1)) return [];
    const inset = (Math.min(d - low, high - d) / c.plane.normal.z) * cos;
    return [{ elementId: c.roof.id, boundary: n - k, a: at(u0), b: at(u1), inset, rise }];
  });
}

/** Řezaná střecha: všechny hranice vrstev i oba líce, které řez kreslí. */
function cutRoofLines(
  m: Model,
  f: SectionFrame,
  roof: Roof,
  pieces: readonly CutPiece[],
): SectionLayerLine[] {
  const n = roofLayers(m, roof).length;
  const bounds = Array.from({ length: n + 1 }, (_, k) => ({
    k,
    points: pointsOf(pieces.filter((p) => p.layer === k || p.layer === k - 1)),
  }));
  return f.parts.flatMap((part) => {
    const inPart = bounds.map((b) => ({
      ...b,
      points: b.points.filter((q) => q.x > part.u0 - NEAR && q.x < part.u1 + NEAR),
    }));
    return roofGeometry(m, roof).planes.flatMap((plane) =>
      planeLines(m, f, { roof, plane, d0: part.d0, bounds: inPart }),
    );
  });
}

/** Střecha v pohledu nebo za rovinou řezu: horní a spodní líc rovin viděných přesně z boku (štít). */
function seenRoofLines(m: Model, s: Section, f: SectionFrame, roof: Roof): SectionLayerLine[] {
  const n = roofLayers(m, roof).length;
  const planes = roofGeometry(m, roof).planes.filter(
    ({ normal: q }) => Math.abs(q.x * f.look.x + q.y * f.look.y) < SLOPED && Math.hypot(q.x, q.y) > SLOPED,
  );
  if (!planes.length) return [];
  return roofProjection(m, roof, f, s.range).flatMap((p) => {
    const plane = planes.find((q) => q.edge === p.plane);
    const points = ringsOf(p.shapes).flat();
    const bounds = [0, n].map((k) => ({ k, points }));
    return plane ? planeLines(m, f, { roof, plane, d0: f.parts[0]?.d0 ?? 0, bounds }) : [];
  });
}

/** Čáry vrstev a šikmých lící, které řez nebo pohled kreslí. */
export const layerLines = sectionMemo((given, s): readonly SectionLayerLine[] => {
  const f = effectiveFrame(given.sectionPresets, s);
  if (f.turn !== undefined || s.piece) return [];
  const els = sectionElements(given, s);
  const m = els.model;
  const cut = s.kind === 'section';
  return withMarked(els, [
    ...(cut ? els.walls.flatMap((x) => wallLines(x.wall.id, shownWallCut(m, x, f, s.range))) : []),
    ...(cut ? els.slabs.flatMap((x) => slabLines(m, s, x.slab, shownSlabCut(m, x, f, s.range))) : []),
    ...els.roofs.flatMap((x) => {
      const pieces = cut ? shownRoofCut(m, x, f, s.range) : [];
      return pieces.length ? cutRoofLines(m, f, x.roof, pieces) : seenRoofLines(m, s, f, x.roof);
    }),
  ]);
}, 'sectionContent');

/** Čára není vodorovná ani svislá (šikmá střecha, povrch ve spádu): výška záleží na místě. */
export const leans = (l: SectionLayerLine): boolean =>
  Math.abs(l.b.x - l.a.x) > 1e-6 && Math.abs(l.b.y - l.a.y) > 0.05;

/** Směr čáry: svislá (vrstva stěny), vodorovná (deska, rovina viděná podél hřebene), nebo šikmá. */
export type LineRun = 'vertical' | 'horizontal' | 'sloped';

export function lineRun(l: SectionLayerLine): LineRun {
  const [du, dz] = [l.b.x - l.a.x, l.b.y - l.a.y];
  if (Math.abs(du) < 1e-6) return 'vertical';
  // Spád ploché střechy je pro kótu vodorovný: tloušťka se měří svisle jako na výkrese skladby.
  return l.rise !== undefined && Math.abs(dz / du) > SLOPED ? 'sloped' : 'horizontal';
}
