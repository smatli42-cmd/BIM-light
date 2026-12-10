// Půdorys stěny pro napojení na střechu (střechy S3): líce referenční a protilehlé strany bez napojení v rozích.
import { tessellate, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Wall } from '../wall/types.ts';
import { wallLine } from '../wall/taper.ts';
import { outlinePolygon } from '../wall/outline.ts';

/** Půdorys stěny bez napojení v rozích (líce referenční a protilehlé strany). */
export function wallFootprint(model: Model, wall: Wall): Vec2[] {
  if (wall.outline) return outlinePolygon(wall);
  // Lichoběžníková stěna: šikmý líc (STAV-steny-tvar).
  const a = tessellate(wallLine(model, wall, (s) => s.faces.ref));
  const b = tessellate(wallLine(model, wall, (s) => s.faces.opp)).reverse();
  return [...a, ...b];
}
