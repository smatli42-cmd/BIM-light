// Čáry, na které jde v řezu délková kóta mimo úrovně a boky: hranice vrstev stěny, desky a střechy a líce šikmé
// střechy (přání z fronty 1. 1. 2027; Revit Aligned Dimension na vrstvy skladby, Archicad kóta podél šikminy). Berou se
// z řezaných kusů kresby, takže vrstva, kterou pohled nekreslí, se ani nekótuje. Nic se neukládá (základ 4).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { slabDrainSurface } from '../flat-roof/slab.ts';
import { layerZ } from '../level-dim/layers.ts';
import type { Model } from '../model/types.ts';
import type { CutPiece } from '../section/cut.ts';
import { sectionMemo } from '../section/drawn-model.ts';
import { effectiveFrame } from '../section/frame.ts';
import { shownSlabCut, shownWallCut } from '../section/shown-cut.ts';
import type { Section } from '../section/types.ts';
import { sectionElements } from '../section/visible.ts';
import { slabLayers } from '../slab-roof/layers.ts';
import type { Slab } from '../slab/types.ts';
import { NEAR, SLOPED, type SectionLayerLine } from './line.ts';
import { withMarked } from './marked.ts';
import { roofLines } from './roof-lines.ts';

export type { SectionLayerLine } from './line.ts';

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
    ...roofLines(given, s),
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
