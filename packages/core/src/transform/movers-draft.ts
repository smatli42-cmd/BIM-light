// Posunovač a tvarovač 2D kresby (služba přesunu a kopie K1, otočení a zrcadlení): klíč výběru draftIds.
// Kresba v půdorysu se hýbe vodorovnou složkou vektoru; kresba v řezu složkou po čáře řezu (u) a svislou (z)
// – vektor z okna řezu je v rovině řezu (section-vector.ts). Otočení a zrcadlení v půdorysu kresbu řezu
// nemění (leží v jiné rovině). Zamčenou položku nejde posunout ani otočit (základ 28).
import { fail } from '../commands/types.ts';
import { draftOf } from '../commands/draft/shared.ts';
import { bakeDim, relinkCopies } from '../drafting/dim2d-live.ts';
import { mapShape, shapeVertices, translateShape } from '../drafting/transform.ts';
import type { DraftItem } from '../drafting/types.ts';
import { relinkLabels } from '../furniture/label.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { effectiveFrame } from '../section/frame.ts';
import { mapPt, type Shaper } from './similar.ts';
import type { Mover, Vec3 } from './types.ts';

const putDrafts = (m: Model, ds: readonly DraftItem[]): Model => ({
  ...m,
  drafts: { ...m.drafts, ...Object.fromEntries(ds.map((d) => [d.id, d])) },
});

/** Posun položky ve vlastních souřadnicích (půdorys x, y; řez u, z; výkres a razítko x, y papíru). */
function planarShift(m: Model, d: DraftItem, v: Vec3): Vec2 {
  if (d.owner.kind !== 'section') return { x: v.x, y: v.y };
  const s = m.sections[d.owner.sectionId];
  if (!s) return { x: 0, y: v.z };
  const f = effectiveFrame(m.sectionPresets, s);
  return { x: v.x * f.right.x + v.y * f.right.y, y: v.z };
}

const unlocked = (d: DraftItem): DraftItem => (d.locked ? fail('lock-violation', '2D kresba je zamčená') : d);

const shifted = (m: Model, d: DraftItem, v: Vec3): DraftItem => ({
  ...d,
  shape: translateShape(d.shape, planarShift(m, d, v)),
});

/** Úchyty v prostoru (z = 0; u kresby v řezu jen body výkresu – slouží přichycení v okně řezu). */
const grips = (d: DraftItem): Vec3[] => shapeVertices(d.shape).map((p) => ({ x: p.x, y: p.y, z: 0 }));

export const draftMover: Mover = {
  key: 'draftIds',
  label: '2D kresba',
  move: (model, ids, v) =>
    putDrafts(
      model,
      ids.map((id) => shifted(model, unlocked(draftOf(model, id)), v)),
    ),
  copy(model, ids, vs, ctx, maps) {
    const copies = vs.flatMap((v, i) => {
      const map = new Map<string, string>();
      const batch = ids.map((id) => {
        const c = {
          ...shifted(model, bakeDim(model, draftOf(model, id)), v),
          id: ctx.newId(),
          locked: false,
        };
        maps[i]?.set(id, c.id);
        map.set(id, c.id);
        return c;
      });
      // Popiska nábytku zkopírovaná s kusem patří kopii kusu (skříně a předměty mapa už má).
      return relinkLabels(relinkCopies(batch, map), maps[i] ?? map);
    });
    return { model: putDrafts(model, copies), created: copies.map((d) => d.id) };
  },
  grips: (model, id) => grips(draftOf(model, id)),
};

export const draftShaper: Shaper = {
  key: 'draftIds',
  transform: (model, ids, t) =>
    putDrafts(
      model,
      ids.map((id) => {
        const d = bakeDim(model, unlocked(draftOf(model, id)));
        if (d.owner.kind !== 'storey') return d;
        return { ...d, shape: mapShape(d.shape, (p) => mapPt(t, p), t.mirrored) };
      }),
    ),
  copy(model, ids, ts, ctx, maps) {
    const copies = ts.flatMap((t, i) => {
      const map = new Map<string, string>();
      const batch = ids.flatMap((id) => {
        const d = bakeDim(model, draftOf(model, id));
        if (d.owner.kind !== 'storey') return [];
        const c = {
          ...d,
          id: ctx.newId(),
          locked: false,
          shape: mapShape(d.shape, (p) => mapPt(t, p), t.mirrored),
        };
        maps[i]?.set(id, c.id);
        map.set(id, c.id);
        return [c];
      });
      return relinkLabels(relinkCopies(batch, map), maps[i] ?? map);
    });
    return { model: putDrafts(model, copies), created: copies.map((d) => d.id) };
  },
};
