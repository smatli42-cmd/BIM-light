// Kontroly střešního okna (návrh střešních oken 3.5) – varování, ne zákaz: spodní hrana pod hranicí
// u otevíravého okna (zábrana proti vypadnutí), horní hrana pod hranicí (výhled vestoje; obojí ne u výlezu),
// sklon mimo rozsah typu, otvor přes hranu roviny (hřeben, nároží, úžlabí, okap) a dvě okna v rovině blíž
// než odstup.
// Hranice jsou v projektu (`project.roofWindowRules`, příkaz project.setRoofWindowRules).
import type { Model, RoofWindowRules } from '../model/types.ts';
import { roofGeometry } from '../roof/planes.ts';
import { insidePoly } from '../roof-frame/spec.ts';
import { allSlabOpenings } from '../slab-opening/geometry.ts';
import type { RoofOpeningPlace, SlabOpening } from '../slab-opening/types.ts';
import { openingCorners, roofPoint, roofWindowType, type RoofWindowFrame } from './frame.ts';

export const ROOF_WINDOW_RULES: RoofWindowRules = { sillMin: 850, headMin: 1850, gap: 100 };

export const roofWindowRules = (model: Model): RoofWindowRules => ({
  ...ROOF_WINDOW_RULES,
  ...model.project.roofWindowRules,
});

/** Výška horní hrany rámu (spodní plocha rámu) nad podlažím okna. */
export function roofWindowHead(
  model: Model,
  f: RoofWindowFrame,
  o: SlabOpening,
  p: RoofOpeningPlace,
): number {
  const level = model.storeys[o.storeyId]?.elevation ?? 0;
  return roofPoint(f, 0, p.t + p.height - f.joint, f.w0).z - level;
}

/** Mezera dvou otvorů v téže rovině (mm, záporná = překryv). */
export function roofOpeningGap(a: RoofOpeningPlace, b: RoofOpeningPlace): number {
  const ds = Math.abs(a.s - b.s) - (a.width + b.width) / 2;
  const dt = Math.max(a.t - (b.t + b.height), b.t - (a.t + a.height));
  return Math.max(ds, dt);
}

/** Přesahuje otvor přes hranu své roviny (hřeben, nároží, úžlabí, okap)? */
export function crossesPlane(model: Model, f: RoofWindowFrame, p: RoofOpeningPlace): boolean {
  const plane = roofGeometry(model, f.roof).planes.find((x) => x.edge === p.edge);
  return !!plane && openingCorners(f, p, 0).some((q) => !insidePoly(q, plane.polygon));
}

function tooClose(model: Model, o: SlabOpening, p: RoofOpeningPlace, gap: number): boolean {
  return allSlabOpenings(model).some((x) => {
    const q = x.roofPlace;
    return (
      x.id !== o.id && !!q && x.hostIds[0] === o.hostIds[0] && q.edge === p.edge && roofOpeningGap(p, q) < gap
    );
  });
}

/** Varování k oknu (prázdné = v pořádku). */
export function roofWindowWarnings(model: Model, f: RoofWindowFrame, o: SlabOpening): string[] {
  const p = o.roofPlace;
  if (!p) return [];
  const r = roofWindowRules(model);
  const t = roofWindowType(model, o);
  const view = !t?.roof?.exit;
  const opens = view && t?.grid.kind === 'panel' && t.grid.op !== 'fixed';
  const head = roofWindowHead(model, f, o, p);
  const slope = f.roof.edges[p.edge]?.slope ?? 0;
  const out: string[] = [];
  if (opens && p.sill < r.sillMin) out.push(`spodní hrana ${Math.round(p.sill)} mm je pod ${r.sillMin} mm`);
  if (view && head < r.headMin) out.push(`horní hrana ${Math.round(head)} mm je pod ${r.headMin} mm`);
  if (t?.roof && (slope < t.roof.slopeMin || slope > t.roof.slopeMax))
    out.push(`sklon ${slope}° je mimo rozsah typu ${t.roof.slopeMin}–${t.roof.slopeMax}°`);
  if (crossesPlane(model, f, p)) out.push('otvor přesahuje přes hranu roviny střechy');
  if (tooClose(model, o, p, r.gap)) out.push(`jiné okno je blíž než ${r.gap} mm`);
  return out;
}
