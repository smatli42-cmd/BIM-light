// Čáry vrstev a líců střechy, jak je řez nebo pohled kreslí: konce podle vrcholů nakreslených ploch, tedy až na hranu
// okapu i k napojení na jinou střechu. Čte je délková i výšková kóta. Nic se neukládá (základ 4).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { planeZ, roofGeometry, type RoofPlane } from '../roof/planes.ts';
import { roofLayerOffsets, roofLayers } from '../roof/queries.ts';
import { roofProjection } from '../roof/section.ts';
import type { Roof } from '../roof/types.ts';
import type { CutPiece } from '../section/cut.ts';
import { sectionMemo } from '../section/drawn-model.ts';
import { atFrame, effectiveFrame, type SectionFrame } from '../section/frame.ts';
import { ringsOf } from '../section/pieces.ts';
import { shownRoofCut } from '../section/shown-cut.ts';
import type { Section } from '../section/types.ts';
import { sectionElements } from '../section/visible.ts';
import { NEAR, SLOPED, type SectionLayerLine } from './line.ts';

const pointsOf = (ps: readonly CutPiece[]): Vec2[] => ps.flatMap((p) => ringsOf(p.shapes).flat());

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
    return [
      { elementId: c.roof.id, boundary: n - k, a: at(u0), b: at(u1), inset, rise, plane: c.plane.edge },
    ];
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
  const lines = roofProjection(m, roof, f, s.range).flatMap((p) => {
    const plane = planes.find((q) => q.edge === p.plane);
    const points = ringsOf(p.shapes).flat();
    const bounds = [0, n].map((k) => ({ k, points }));
    return plane ? planeLines(m, f, { roof, plane, d0: f.parts[0]?.d0 ?? 0, bounds }) : [];
  });
  return lines.map((l) => ({ ...l, seen: true }));
}

/** Čáry střech řezu: řezaná střecha všemi hranicemi, střecha v pohledu z boku oběma líci. */
export const roofLines = sectionMemo((given, s): readonly SectionLayerLine[] => {
  const f = effectiveFrame(given.sectionPresets, s);
  if (f.turn !== undefined || s.piece) return [];
  const els = sectionElements(given, s);
  return els.roofs.flatMap((x) => {
    const pieces = s.kind === 'section' ? shownRoofCut(els.model, x, f, s.range) : [];
    return pieces.length
      ? cutRoofLines(els.model, f, x.roof, pieces)
      : seenRoofLines(els.model, s, f, x.roof);
  });
}, 'sectionContent');
