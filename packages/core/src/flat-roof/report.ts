// Souhrn spádu desky pro dotaz AI a info box (plocha-strecha P1): hřbety, úžlabí, šipky, nejvyšší a nejnižší
// bod horního líce a objem spádové vrstvy; P3 typy vpustí, dělicí čáry, přepady a spád úžlabí (Rozhodl Code 4 návrhu: výkaz dá objem a tloušťky, ne kladečský plán).
import { clipRect, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { slabPlan } from '../slab/plan.ts';
import { pointInSlab } from '../slab/pick.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { area, evalLin } from './convex.ts';
import { drainDiameter, drainLabel, slabScuppers } from './check.ts';
import { creases, slopeArrows } from './creases.ts';
import {
  drainageMinThickness,
  layerFaces,
  levelThickness,
  raiseOf,
  slabDrainSurface,
  slabDrains,
  slabLayerStack,
} from './slab.ts';
import { edgeStripAreas } from './edge-strip.ts';
import { levelReport } from './level-report.ts';
import type { SurfaceFace } from './surface.ts';

/** Integrál lineární výšky přes jednoduchý mnohoúhelník (mm³) se znaménkem plochy: plocha × hodnota v těžišti. */
function linearVolume(ring: readonly Vec2[], at: (p: Vec2) => number): number {
  const [o, ...rest] = ring;
  if (!o) return 0;
  let sum = 0;
  for (let i = 0; i + 1 < rest.length; i++) {
    const [b, c] = [rest[i] as Vec2, rest[i + 1] as Vec2];
    sum += (area([o, b, c]) * (at(o) + at(b) + at(c))) / 3;
  }
  return sum;
}

/** Integrál výšky `at` (na ploše lineární) přes část plochy v půdorysu desky `plan` bez otvorů (mm³). */
function volumeOver(plan: readonly PlanePolygon[], face: SurfaceFace, at: (p: Vec2) => number): number {
  const rings = (p: PlanePolygon) =>
    Math.abs(linearVolume(p.outer, at)) - p.holes.reduce((a, h) => a + Math.abs(linearVolume(h, at)), 0);
  return clipRect(plan, face.poly).reduce((a, p) => a + rings(p), 0);
}

/**
 * Integrál přírůstku přes desku bez otvorů (mm³). S `cap` integrál min(přírůstek, cap) – plochy musí být rozdělené
 * v čáře přírůstek = cap (`layerFaces`).
 */
const extraVolume = (plan: readonly PlanePolygon[], faces: readonly SurfaceFace[], cap = Infinity): number =>
  faces.reduce((sum, f) => sum + volumeOver(plan, f, (p) => Math.min(cap, evalLin(f.lin, p))), 0);

/**
 * Objem spádového klínu nad nejmenší tloušťkou desky (mm³) v půdorysu `plan` (deska bez otvorů): přírůstek
 * spádové vrstvy bez toho, co pojme vyrovnávací vrstva. Bez spádu 0.
 */
export function slabWedgeVolume(model: Model, slab: Slab, plan: readonly PlanePolygon[]): number {
  const s = slabDrainSurface(model, slab);
  if (!s) return 0;
  const level = levelThickness(model, slab);
  return layerFaces(model, slab, s).reduce((sum, f) => {
    // Na ploše je zvednutí lineární (layerFaces); na které straně zlomu leží, řekne její střed.
    const mid = f.poly.reduce((a, p) => ({ x: a.x + p.x / f.poly.length, y: a.y + p.y / f.poly.length }), {
      x: 0,
      y: 0,
    });
    if (raiseOf(evalLin(f.lin, mid), level) <= 0) return sum;
    return sum + volumeOver(plan, f, (p) => evalLin(f.lin, p) - (level ?? 0));
  }, 0);
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const m3 = (mm3: number) => Math.round((mm3 / 1e9) * 1000) / 1000;
const pt = (p: Vec2) => ({ x: r1(p.x), y: r1(p.y) });

/** Proč deska spád nemá (null = má). */
export function drainageProblem(model: Model, slab: Slab): string | null {
  if (slab.slabFunction !== 'roof') return 'deska nemá funkci Střecha';
  if (slabLayerStack(model, slab).variable < 0) return 'skladba nemá spádovou vrstvu';
  const d = slab.drainage;
  if (!d || d.mode === 'none' || d.slope <= 0) return 'bez spádu';
  const drains = slabDrains(model, slab.id);
  if (d.mode === 'drains' && !drains.length) return 'deska nemá vpusť';
  // Po změně obrysu může vpusť zůstat mimo desku nebo v otvoru – spád se k ní dál počítá, uživatel ji posune.
  const out = drains.filter((x) => !pointInSlab(slab, x.point)).length;
  if (d.mode === 'drains' && out) return `${out === 1 ? 'vpusť leží' : `${out} vpusti leží`} mimo desku`;
  return null;
}

export function drainageReport(model: Model, slab: Slab) {
  const s = slabDrainSurface(model, slab);
  const lv = slabLevels(model, slab);
  const min = drainageMinThickness(model, slab);
  const extras = s ? s.faces.flatMap((f) => f.poly.map((p) => evalLin(f.lin, p))) : [0];
  const maxExtra = Math.max(0, ...extras);
  const plan = slabPlan(model, slab);
  return {
    slabId: slab.id,
    drainage: slab.drainage ?? null,
    problem: drainageProblem(model, slab),
    drains: slabDrains(model, slab.id).map((d, i) => ({
      id: d.id,
      label: drainLabel(model, d, i),
      typeId: d.typeId ?? null,
      point: pt(d.point),
      diameter: drainDiameter(model, d),
    })),
    /** Ruční dělicí čáry (P3) a přepady v atikách. */
    lines: slab.drainage?.lines ?? [],
    scuppers: slabScuppers(model, slab).map((o) => ({
      id: o.id,
      wallId: o.hostId,
      width: o.width,
      height: o.height,
    })),
    /** Horní líc nad ±0,000: nejnižší (u vpusti) a nejvyšší bod (mm). */
    lowest: r1(lv.top),
    highest: r1(lv.top + raiseOf(maxExtra, levelThickness(model, slab))),
    /** Tloušťka spádové vrstvy: nejmenší a největší (mm); objem v m³. */
    minThickness: min,
    maxThickness: min === null ? null : r1(min + maxExtra),
    volume: min === null ? 0 : m3(polygonsArea(plan) * min + (s ? extraVolume(plan, s.faces) : 0)),
    /** Vyrovnávací vrstva (P4): tloušťky, objem, kolik chybí; proč nepůsobí. */
    ...levelReport(model, slab, s, maxExtra, polygonsArea(plan), (faces, cap) =>
      extraVolume(plan, faces, cap),
    ),
    /** Kačírkový pás (P4): šířka, materiál, plocha pásu a vegetace (m²). */
    edgeStrip: edgeStripAreas(slab, plan),
    ridges: s
      ? creases(s, slab.outline)
          .filter((c) => c.kind === 'ridge')
          .map((c) => [pt(c.a), pt(c.b)])
      : [],
    valleys: s
      ? creases(s, slab.outline)
          .filter((c) => c.kind === 'valley')
          .map((c) => ({ a: pt(c.a), b: pt(c.b), slope: r1(c.slope) }))
      : [],
    arrows: s ? slopeArrows(s).map((a) => ({ at: pt(a.at), dir: a.dir, slope: r1(a.slope) })) : [],
  };
}
