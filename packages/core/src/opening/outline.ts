// Skutečný tvar otvoru v pohledu na stěnu (revize 40-2): otvor vlastního tvaru, okno s obloukem, šikmou hlavou nebo
// kruhové zabírá ve stěně méně než svůj obdélník šířka × výška.
import { signedArea } from '../junction/half-plane.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { openingShape, viewedType } from '../window/outline.ts';
import { fillPlace } from '../window/place.ts';
import { clipConvex, rectPolygon } from '../window/shape.ts';
import { openingLevels } from './geometry.ts';
import type { Opening } from './types.ts';

/** Obrys otvoru: x po stěně od začátku otvoru, y od jeho spodní hrany (mm). */
export function openingOutline(m: Model, o: Opening): readonly Vec2[] {
  if (o.profile.kind === 'polygon') return o.profile.points;
  const place = fillPlace(m, o);
  const host = m.elements[o.hostId];
  if (!place && host?.category === 'wall') {
    // Přerušení nadezdívky u okapu sahá až ke střeše (geometry.ts), výš než zadaná výška.
    const { bottom, top } = openingLevels(m, o, host);
    return rectPolygon({ x0: 0, z0: 0, x1: o.width, z1: top - bottom });
  }
  if (!place || place.type.shape.kind === 'rect')
    return rectPolygon({ x0: 0, z0: 0, x1: o.width, z1: o.height });
  // Tvar okna se kreslí z pohledu ze strany otvírání – ten může jít proti směru stěny.
  const own = openingShape(viewedType(place.type, place.fill.mirror, o.width, o.height));
  return place.xAlongS ? own : own.map((p) => ({ x: o.width - p.x, y: p.y })).reverse();
}

/** Plocha otvoru (mm²), případně jen její části mezi výškami `from` a `to` nad spodní hranou otvoru. */
export function openingAreaMm2(m: Model, o: Opening, from = -Infinity, to = Infinity): number {
  const outline = openingOutline(m, o);
  const high = Math.max(...outline.map((p) => p.y));
  const [z0, z1] = [Math.max(from, 0), Math.min(to, high)];
  if (z1 <= z0) return 0;
  const whole = z0 <= 0 && z1 >= high;
  const band = rectPolygon({ x0: 0, z0, x1: o.width, z1 });
  return Math.abs(signedArea(whole ? outline : clipConvex(outline, band)));
}
