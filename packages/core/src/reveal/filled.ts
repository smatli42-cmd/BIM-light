// Prázdný otvor vyplněný jinou stěnou (přerušení nadezdívky pod čelem vikýře v líci fasády, nález 1. 1. 2027): zdi na
// sebe v kraji otvoru dosedají, ostění tam není a omítka by ležela uvnitř čela. Pozná se ze stěn, ne z generátoru,
// takže platí i pro odpojený vikýř.
import { cross, dot, norm, sub, type Vec2 } from '../geometry/index.ts';
import { readValue } from '../memo/read-value.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { openingSpan } from '../opening/geometry.ts';
import type { Opening } from '../opening/types.ts';
import { crossSection } from '../wall/layers.ts';
import { leftOffsetOf } from '../wall/offset.ts';
import { wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';

/** Stojí v obou krajích otvoru jedna rovnoběžná stěna na celou jeho výšku? */
export const filledByWall = (model: Model, o: Opening, wall: Wall): boolean =>
  !o.fill &&
  o.kind === 'through' &&
  wall.path.kind === 'line' &&
  readValue(model, `filledByWall/${o.id}`, (m) => compute(m, o, wall));

function compute(m: Model, o: Opening, wall: Wall): boolean {
  if (wall.path.kind !== 'line') return false;
  const dir = norm(sub(wall.path.end, wall.path.start));
  const { start } = wall.path;
  const { ref, opp } = wallSection(m, wall).faces;
  const mid = (ref + opp) / 2;
  const at = (s: number): Vec2 => ({
    x: start.x + dir.x * s - dir.y * mid,
    y: start.y + dir.y * s + dir.x * mid,
  });
  const { s0, s1 } = openingSpan(o);
  const jambs = [at(s0 + 1), at(s1 - 1)];
  // Jen zadané výšky (jako dormer/knee-gap.ts): skutečné by se ptaly na geometrii stěn, která ostění právě čte.
  const host = resolveHeight(m, wall.height);
  const [bottom, top] = [host.bottom + o.sill, Math.min(host.top, host.bottom + o.sill + o.height)];
  return Object.values(m.elements).some((w) => {
    if (w.category !== 'wall' || w.id === wall.id || !holds(m, w, dir, jambs)) return false;
    const h = resolveHeight(m, w.height);
    return h.bottom <= bottom + 1 && h.top >= top - 1;
  });
}

/** Leží body v tloušťce rovné stěny `w` rovnoběžné se směrem `dir`? */
function holds(m: Model, w: Wall, dir: Vec2, points: readonly Vec2[]): boolean {
  if (w.path.kind !== 'line') return false;
  const { path } = w;
  const along = sub(path.end, path.start);
  const own = norm(along);
  const band = m.wallTypes[w.typeId]?.bands.at(-1);
  if (!band || Math.abs(cross(own, dir)) > 0.01) return false;
  const { ref, opp } = crossSection(w, band).faces;
  const length = dot(along, own);
  return points.every((p) => {
    const [s, d] = [dot(sub(p, path.start), own), leftOffsetOf(path, p)];
    return s >= 0 && s <= length && d > Math.min(ref, opp) && d < Math.max(ref, opp);
  });
}
