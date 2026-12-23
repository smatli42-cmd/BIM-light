// Posun samotného základu: samostatný pas celý, pas pod stěnou jen kolmo – odsazení osy jako ruční úprava
// (návrh 3.4). Stěnou se nikdy nehýbe.
import { dot, tangentAt, translatePath, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { solvedFooting, type FootingSolved } from './foundation.ts';
import type { Footing } from './types.ts';

export function shiftedFooting(s: FootingSolved, v: Vec2): Footing {
  const f = s.footing;
  if (f.place.on === 'line') return { ...f, place: { ...f.place, path: translatePath(f.place.path, v) } };
  const t = tangentAt(s.axis, 'start');
  const by = Math.round(dot(v, { x: -t.y, y: t.x }) * s.outward * 10) / 10;
  return by ? { ...f, manual: { ...f.manual, offset: s.values.offset + by } } : f;
}

export function shiftFooting(m: Model, id: Id, v: Vec2): Model {
  const s = solvedFooting(m, id);
  return s ? { ...m, footings: { ...m.footings, [id]: shiftedFooting(s, v) } } : m;
}
