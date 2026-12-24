// Posun samotného základu: samostatný celý, pas pod stěnou jen kolmo a patka pod sloupkem odsazením X, Y – ruční
// úprava (návrh 3.4). Stěnou ani sloupkem se nikdy nehýbe.
import type { Beam } from '../beam/types.ts';
import { add, dot, sub, tangentAt, translatePath, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { solvedFooting, type FootingSolved } from './foundation.ts';
import { padDir, postFoot } from './pads.ts';
import type { Footing } from './types.ts';

const tenth = (v: number) => Math.round(v * 10) / 10;

/** Ruční odsazení a natočení patky vůči sloupku; nuly se nezapisují. */
function withPadManual(f: Footing, v: { offset: number; offsetY: number; angle: number }): Footing {
  const { offset: _x, offsetY: _y, angle: _a, ...rest } = f.manual ?? {};
  const set = Object.fromEntries(Object.entries(v).filter(([, x]) => x));
  const { manual: _old, ...plain } = f;
  const manual = { ...rest, ...set };
  return Object.keys(manual).length ? { ...plain, manual } : plain;
}

/** Patka pod sloupkem `post` tak, aby měla střed `at` a směr šířky `dir` (zrcadlo; obdélník je stejný po 180°). */
export function padOnPost(m: Model, f: Footing, post: Beam, at: Vec2, dir: Vec2): Footing {
  const foot = postFoot(m, post);
  const d = padDir(foot.angle);
  const v = sub(at, foot.at);
  const deg = (Math.atan2(dir.y, dir.x) * 180) / Math.PI - foot.angle;
  const angle = Math.round((deg - 180 * Math.round(deg / 180)) * 1e4) / 1e4;
  return withPadManual(f, { offset: tenth(dot(v, d)), offsetY: tenth(dot(v, { x: -d.y, y: d.x })), angle });
}

/** Patka pod sloupkem: odsazení ve směru průřezu sloupku (nulové se nezapisuje). */
function shiftedPad(m: Model, s: FootingSolved, v: Vec2): Footing {
  const f = s.footing;
  if (!s.post) return f;
  const d = padDir(postFoot(m, s.post).angle);
  const offset = tenth(s.values.offset + dot(v, d));
  const offsetY = tenth(s.values.offsetY + dot(v, { x: -d.y, y: d.x }));
  return withPadManual(f, { offset, offsetY, angle: s.values.angle });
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
