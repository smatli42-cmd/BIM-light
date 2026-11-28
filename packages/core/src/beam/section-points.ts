// Body trámu v okně řezu (S4a): bod výkresu řezu (u, z) leží v rovině řezu → 3D bod modelu; v příčném řezu
// se tak kreslí celá vazba krovu ve skutečných výškách (zaměření). Konce trámu na výkrese (úchopy) a body
// pro přichytávání (rohy průřezů a konce os trámů). Jen výpočet.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { atFrame, effectiveFrame, toFrame, type SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { beamSolid } from './geometry.ts';
import type { Beam, BeamPoint } from './types.ts';
import { allBeams } from './queries.ts';
import { beamCut } from './section.ts';

/** Úsek řezu, do kterého spadá u (zalomený řez), jinak nejbližší. */
function partAt(f: SectionFrame, u: number) {
  const inside = f.parts.find((p) => u >= p.u0 - 1e-6 && u <= p.u1 + 1e-6);
  return inside ?? f.parts.reduce((a, b) => (Math.abs(b.u0 - u) < Math.abs(a.u0 - u) ? b : a));
}

/** 3D bod modelu (z absolutně nad ±0,000) z bodu výkresu řezu v rovině řezu (nebo v hloubce d). */
export function sectionToModel(model: Model, s: Section, uz: Vec2, depth?: number): Vec3 {
  const f = effectiveFrame(model.sectionPresets, s);
  const d = depth ?? partAt(f, uz.x).d0;
  const xy = atFrame(f, uz.x, d);
  return { x: xy.x, y: xy.y, z: uz.y };
}

/** Bod osy trámu (z nad podlažím) z bodu výkresu řezu. */
export function sectionBeamPoint(
  model: Model,
  s: Section,
  uz: Vec2,
  storeyId: string,
  depth?: number,
): BeamPoint {
  const p = sectionToModel(model, s, uz, depth);
  const r = (v: number) => Math.round(v * 10) / 10;
  return { x: r(p.x), y: r(p.y), z: r(p.z - (model.storeys[storeyId]?.elevation ?? 0)) };
}

/** Konce osy trámu na výkrese řezu (u, z) a jejich hloubka d (vůči počátku řezu). */
export function beamEndsInSection(model: Model, s: Section, b: Beam) {
  const f = effectiveFrame(model.sectionPresets, s);
  const { axis } = beamSolid(model, b);
  return (['start', 'end'] as const).map((end) => {
    const p = end === 'start' ? axis.a : axis.b;
    const q = toFrame(f, p);
    return { end, u: q.u, z: p.z, d: q.d };
  });
}

/** Body pro přichytávání v řezu: rohy proříznutých průřezů trámů a konce os trámů v rovině řezu. */
export function sectionBeamSnaps(model: Model, s: Section): Vec2[] {
  const f = effectiveFrame(model.sectionPresets, s);
  return allBeams(model).flatMap((b) => {
    const corners = beamCut(model, b, f, s.range).flatMap((p) => p.shapes.flatMap((sh) => sh.outer));
    const ends = beamEndsInSection(model, s, b)
      .filter((e) => f.parts.some((p) => Math.abs(e.d - p.d0) < 1))
      .map((e) => ({ x: e.u, y: e.z }));
    return [...corners, ...ends];
  });
}
