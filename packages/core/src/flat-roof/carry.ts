// Vpusti a směr spádu jdou s deskou (plocha-strecha P1, kontrola rozdílu): posun, otočení, zrcadlení
// i kopie desky zobrazí body vpustí a úhly spádu stejnou funkcí jako obrys. Kopie desky dostane kopie vpustí,
// jinak by její spád „k vpustem“ bez vpustí tiše zmizel.
import { putDrains, putElements } from '../model/update.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Slab } from '../slab/types.ts';

type MapPoint = (p: Vec2) => Vec2;

/** Úhel (stupně) po zobrazení: směr jednotkového vektoru zobrazený funkcí bodu. */
const mappedAngle = (f: MapPoint, deg: number): number => {
  const r = (deg * Math.PI) / 180;
  const o = f({ x: 0, y: 0 });
  const e = f({ x: Math.cos(r), y: Math.sin(r) });
  const a = (Math.atan2(e.y - o.y, e.x - o.x) * 180) / Math.PI;
  return Math.round((((a % 360) + 360) % 360) * 1e6) / 1e6;
};

/** Spád desky po zobrazení (směr roviny, natočení rastru a dělicí čáry P3). */
export const mappedDrainage = (s: Slab, f: MapPoint): Slab => {
  const d = s.drainage;
  if (!d || (d.direction === undefined && d.angle === undefined && !d.lines?.length)) return s;
  return {
    ...s,
    drainage: {
      ...d,
      ...(d.lines?.length && { lines: d.lines.map((l) => ({ ...l, a: f(l.a), b: f(l.b) })) }),
      ...(d.direction !== undefined && { direction: mappedAngle(f, d.direction) }),
      ...(d.angle !== undefined && { angle: mappedAngle(f, d.angle) }),
    },
  };
};

/** Vpusti desek `ids` (a jejich spád) zobrazené funkcí bodu; deska sama se nemění kromě spádu. */
export const carryDrains = (m: Model, ids: ReadonlySet<Id>, f: MapPoint): Model => {
  const slabs = [...ids].map((id) => m.elements[id]).filter((e): e is Slab => e?.category === 'slab');
  const moved = putDrains(
    m,
    Object.values(m.drains)
      .filter((d) => ids.has(d.hostId))
      .map((d) => ({ ...d, point: f(d.point) })),
  );
  return putElements(
    moved,
    slabs.filter((s) => s.drainage).map((s) => mappedDrainage(s, f)),
  );
};

/** Kopie vpustí z desky `from` na desku `to` (body zobrazené funkcí `f`). */
export const copyDrains = (m: Model, from: Id, to: Id, f: MapPoint, newId: () => Id): Model =>
  putDrains(
    m,
    Object.values(m.drains)
      .filter((d) => d.hostId === from)
      .map((d) => ({ ...d, id: newId(), hostId: to, point: f(d.point) })),
  );
