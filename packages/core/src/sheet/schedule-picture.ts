// Obrázek prvku ve výkazu na papíře: kresba zdroje výkazu přepočtená na mm papíru, levý dolní roh v 0,0. Velikost
// dává měřítko výkazu, takže se obrázek neořízne ani nezdeformuje – místo se přizpůsobí jemu. Stejný obrázek
// ukazuje okno výkazu, výkres i export do PDF.
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { SCHEDULE_SOURCE_DEFS } from '../schedule/compute.ts';
import { pictureSettings } from '../schedule/picture.ts';
import type { ScheduleDef, SchedulePicture, ScheduleSource } from '../schedule/types.ts';
import { envelope } from './envelope.ts';

export interface PaperPicture {
  readonly w: number;
  readonly h: number;
  /** Primitiva v mm papíru (měřítko 1). */
  readonly primitives: readonly Primitive[];
}

/** Posune (a zmenší) primitivum; výšky písma a šrafy jsou v mm papíru už teď. */
export function movePrimitive(p: Primitive, to: (q: Vec2) => Vec2): Primitive {
  if (p.kind === 'text') return { ...p, at: to(p.at) };
  if (p.kind === 'line') return { ...p, points: p.points.map(to) };
  if (p.kind !== 'hatch') return { ...p, polygon: p.polygon.map(to) };
  const curves = p.curves && { curves: p.curves.map((c) => c.map(to)) };
  return { ...p, polygon: p.polygon.map(to), origin: to(p.origin), ...curves };
}

function toPaper(d: Drawing): PaperPicture | null {
  const box = envelope(d);
  if (!box) return null;
  const { min, max } = box;
  const to = (q: Vec2) => ({ x: (q.x - min.x) / d.scale, y: (q.y - min.y) / d.scale });
  return {
    w: (max.x - min.x) / d.scale,
    h: (max.y - min.y) / d.scale,
    primitives: d.primitives.map((p) => movePrimitive(p, to)),
  };
}

/** Hotové obrázky jednoho výkazu podle prvku: drží se celé, i když má výkaz stovky řádků. */
const pictures = modelMemo(
  (source: ScheduleSource, p: SchedulePicture) => `${source}:${JSON.stringify(p)}`,
  () => new Map<Id, PaperPicture | null>(),
  6,
);

function take(m: Model, source: ScheduleSource, id: Id, p: SchedulePicture): PaperPicture | null {
  const done = pictures(m, source, p);
  const old = done.get(id);
  if (old !== undefined) return old;
  const d = SCHEDULE_SOURCE_DEFS[source].picture?.draw(m, id, p);
  const made = d ? toPaper(d) : null;
  done.set(id, made);
  return made;
}

/** Obrázek prvku podle nastavení výkazu; vypnutý obrázek nebo prvek bez obrázku = null. */
export function schedulePicture(m: Model, def: ScheduleDef, id: Id | undefined): PaperPicture | null {
  const p = pictureSettings(SCHEDULE_SOURCE_DEFS[def.source], def);
  return p?.on && id ? take(m, def.source, id, p) : null;
}
