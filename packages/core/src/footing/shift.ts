// Posun samotného základu: samostatný celý, pas pod stěnou jen kolmo a patka pod sloupkem odsazením X, Y – ruční
// úprava (návrh 3.4). Stěnou ani sloupkem se nikdy nehýbe.
import { add, dot, tangentAt, translatePath, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { solvedFooting, type FootingSolved } from './foundation.ts';
import { padDir, postFoot } from './pads.ts';
import type { Footing } from './types.ts';

const tenth = (v: number) => Math.round(v * 10) / 10;

/** Patka pod sloupkem: odsazení ve směru průřezu sloupku (nulové se nezapisuje). */
function shiftedPad(m: Model, s: FootingSolved, v: Vec2): Footing {
  const f = s.footing;
  if (!s.post) return f;
  const d = padDir(postFoot(m, s.post).angle);
  const offset = tenth(s.values.offset + dot(v, d));
  const offsetY = tenth(s.values.offsetY + dot(v, { x: -d.y, y: d.x }));
  const { offset: _x, offsetY: _y, ...rest } = f.manual ?? {};
  const manual = { ...rest, ...(offset && { offset }), ...(offsetY && { offsetY }) };
  const { manual: _old, ...plain } = f;
  return Object.keys(manual).length ? { ...plain, manual } : plain;
}

export function shiftedFooting(m: Model, s: FootingSolved, v: Vec2): Footing {
  const f = s.footing;
  if (f.place.on === 'point') return { ...f, place: { ...f.place, at: add(f.place.at, v) } };
  if (s.pad) return shiftedPad(m, s, v);
  if (f.place.on === 'line') return { ...f, place: { ...f.place, path: translatePath(f.place.path, v) } };
  const t = tangentAt(s.axis, 'start');
  const by = Math.round(dot(v, { x: -t.y, y: t.x }) * s.outward * 10) / 10;
  return by ? { ...f, manual: { ...f.manual, offset: s.values.offset + by } } : f;
}

export function shiftFooting(m: Model, id: Id, v: Vec2): Model {
  const s = solvedFooting(m, id);
  return s ? { ...m, footings: { ...m.footings, [id]: shiftedFooting(m, s, v) } } : m;
}
