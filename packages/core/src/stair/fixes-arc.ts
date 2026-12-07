// Oprava úzkého stupně ramene po oblouku (etapa K4a; ČSN 73 4130 – kosý stupeň v nejužším místě ≥ 130 mm):
// nejužší místo je tětiva na vnitřním okraji, roste s vnitřním poloměrem (úhel stupně zůstane). Nabídne se
// vnitřní poloměr zaokrouhlený nahoru na 10 mm, jen když po něm zůstane rameno široké aspoň 600 mm a nález
// opravdu zmizí (vyzkoušeno nanečisto). Hotové volání `stair.setFootprint › zone, inner`.
import type { Model } from '../model/types.ts';
import type { StairFix } from './fixes.ts';
import { isArcFlight } from './footprint.ts';
import { resizeArc } from './footprint-grips-arc.ts';
import type { StairGeometry } from './geometry.ts';
import type { Stair } from './types.ts';

type Geometry = (m: Model, s: Stair) => StairGeometry | string;

/** Nejmenší šířka ramene, kterou oprava ještě nabídne (mm). */
const MIN_WIDTH = 600;

export function arcFixes(
  model: Model,
  s: Stair,
  g: StairGeometry,
  min: number,
  geometry: Geometry,
): StairFix[] {
  const out: StairFix[] = [];
  for (const f of g.skeleton.flights) {
    const z = s.footprint[f.zone];
    if (!f.arc || f.narrowest === null || f.narrowest >= min - 0.5 || z?.kind !== 'flight' || !isArcFlight(z))
      continue;
    const half = Math.sin((Math.abs(f.arc.step) * Math.PI) / 360);
    if (half <= 0) continue;
    const inner = Math.ceil(min / (2 * half) / 10) * 10;
    if (f.arc.outer - inner < MIN_WIDTH) continue;
    const zones = s.footprint.map((x, i) => (i === f.zone ? resizeArc(z, { inner }) : x));
    const alt = geometry(model, { ...s, footprint: zones });
    const after = typeof alt === 'string' ? null : alt.skeleton.flights[f.index]?.narrowest;
    if (after === null || after === undefined || after < min - 0.5) continue;
    out.push({
      command: 'stair.setFootprint',
      args: { stairId: s.id, zone: f.zone + 1, inner },
      effect: `rameno ${f.index + 1}: vnitřní poloměr ${inner} mm (šířka ${Math.round(f.arc.outer - inner)}, nejužší ${Math.round(after)} mm)`,
    });
  }
  return out;
}
