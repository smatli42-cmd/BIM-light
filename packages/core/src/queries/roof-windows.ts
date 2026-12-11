// Dotaz na střešní okna pro AI (návrh střešních oken 3.7): rovina, sklon, poloha, výška spodní a horní hrany
// nad podlažím, rozměr, pole mezi krokvemi / výměna a upozornění (výška spodní hrany, sklon mimo typ).
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { roofPoint, roofWindowFrame, roofWindowType } from '../roof-window/frame.ts';
import { rafterBayCenter } from '../roof-window/place.ts';
import { allSlabOpenings } from '../slab-opening/geometry.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { defineQuery } from './types.ts';

/** Nejnižší výška spodní hrany otevíravého okna nad podlahou (zábrana proti vypadnutí, mm). */
export const ROOF_SILL_MIN = 850;

function row(model: Model, o: SlabOpening) {
  const f = roofWindowFrame(model, o);
  const p = o.roofPlace;
  if (!f || !p) return [];
  const t = roofWindowType(model, o);
  const level = model.storeys[o.storeyId]?.elevation ?? 0;
  const head = roofPoint(f, 0, p.t + p.height - f.joint, f.w0).z - level;
  const slope = f.roof.edges[p.edge]?.slope ?? 0;
  const warnings = [
    ...(p.sill < ROOF_SILL_MIN && t?.grid.kind === 'panel' && t.grid.op !== 'fixed'
      ? [`spodní hrana ${Math.round(p.sill)} mm je pod ${ROOF_SILL_MIN} mm`]
      : []),
    ...(t?.roof && (slope < t.roof.slopeMin || slope > t.roof.slopeMax)
      ? [`sklon ${slope}° je mimo rozsah typu ${t.roof.slopeMin}–${t.roof.slopeMax}°`]
      : []),
  ];
  return [
    {
      id: o.id,
      roofId: f.roof.id,
      edge: p.edge,
      slope,
      storeyId: o.storeyId,
      typeId: o.fill?.typeId ?? null,
      typeName: t?.name ?? null,
      tag: o.fill?.tag ?? null,
      code: t?.roof?.code ?? null,
      s: Math.round(p.s),
      t: Math.round(p.t),
      anchor: p.anchor,
      sill: Math.round(p.sill),
      head: Math.round(head),
      opening: { width: p.width, height: p.height },
      frame: { width: p.width - 2 * f.joint, height: p.height - 2 * f.joint },
      inRafterBay: rafterBayCenter(model, f, p.s, p.width) !== null,
      warnings,
    },
  ];
}

export const roofWindowList = defineQuery<Record<string, never>, unknown>({
  name: 'roofWindow.list',
  label: 'Střešní okna',
  description:
    'Střešní okna projektu: rovina (roofId, edge), sklon (°), typ a označení, s / t (mm, poloha v rovině), ' +
    'ukotvení, sill / head = výška spodní / horní hrany rámu nad podlažím (mm), stavební otvor a rám, ' +
    'inRafterBay = vejde se do pole mezi krokvemi, warnings (spodní hrana pod 850 mm, sklon mimo typ).',
  group: 'Střešní okno',
  params: S.object({}, []),
  run: (model) => allSlabOpenings(model).flatMap((o) => row(model, o)),
});
